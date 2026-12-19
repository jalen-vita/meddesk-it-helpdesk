import type { AnalyzerResult, DiagnosticFinding } from '../types'

function finding(
  partial: Omit<DiagnosticFinding, 'id'> & { id?: string },
  index: number,
): DiagnosticFinding {
  return { id: partial.id ?? `F${index + 1}`, ...partial }
}

function detectLogType(text: string): string {
  const lower = text.toLowerCase()
  if (lower.includes('windows ip configuration') || lower.includes('ipv4 address')) {
    return 'ipconfig /all'
  }
  if (lower.includes('tracing route') || lower.includes('tracert')) {
    return 'tracert'
  }
  if (lower.includes('pinging ') || lower.includes('packets: sent')) {
    return 'ping'
  }
  if (
    lower.includes('event id') ||
    lower.includes('microsoft-windows-security-auditing') ||
    /\b(4625|4740|41|6008|10016)\b/.test(text)
  ) {
    return 'event log'
  }
  return 'mixed / unknown'
}

function analyzeIpconfig(text: string): DiagnosticFinding[] {
  const findings: DiagnosticFinding[] = []
  const ipv4 = text.match(/(?:Autoconfiguration )?IPv4 Address[.\s]*:\s*([0-9.]+)/i)?.[1]
  const gateway = text.match(/Default Gateway[.\s]*:\s*([0-9.]+)/i)?.[1]
  const dhcp = text.match(/DHCP Enabled[.\s]*:\s*(Yes|No)/i)?.[1]
  const dnsBlock = text.match(/DNS Servers[.\s]*:\s*([0-9.\s]+)/i)?.[1] ?? ''
  const media = /Media State[.\s]*:\s*Media disconnected/i.test(text)
  const mask = text.match(/Subnet Mask[.\s]*:\s*([0-9.]+)/i)?.[1]

  if (media) {
    findings.push(
      finding(
        {
          severity: 'critical',
          title: 'NIC reports media disconnected',
          evidence: 'Media State: Media disconnected',
          rootCause:
            'The workstation has no live Ethernet link. Common causes are a loose cable, dead wall jack, or disabled adapter.',
          steps: [
            'Reseat both ends of the patch cable and try a known-good jack.',
            'Confirm the adapter is enabled in Device Manager or ncpa.cpl.',
            'If the link light stays dark, swap the cable and escalate the wall jack to facilities/network.',
          ],
          commands: ['Get-NetAdapter | Format-Table Name, Status, LinkSpeed', 'ipconfig /all'],
        },
        findings.length,
      ),
    )
  }

  if (ipv4?.startsWith('169.254.')) {
    findings.push(
      finding(
        {
          severity: 'critical',
          title: 'APIPA address assigned (169.254.x.x)',
          evidence: `IPv4 Address: ${ipv4}${mask ? ` / ${mask}` : ''}; DHCP Enabled: ${dhcp ?? 'unknown'}`,
          rootCause:
            'The client asked for DHCP and received no offer, so Windows self-assigned an APIPA address. The PC cannot reach the clinic gateway or EHR.',
          steps: [
            'Confirm the cable/Wi-Fi link is up before chasing DHCP.',
            'Release and renew the lease, then verify a clinic VLAN address returns.',
            'If APIPA remains, check the access switch port, DHCP helper, and scope availability.',
          ],
          commands: [
            'ipconfig /release',
            'ipconfig /renew',
            'ipconfig /all',
            'ping <clinic-gateway>',
          ],
        },
        findings.length,
      ),
    )
  }

  if (ipv4 && !gateway) {
    findings.push(
      finding(
        {
          severity: 'warning',
          title: 'No default gateway listed',
          evidence: `IPv4 Address: ${ipv4}; Default Gateway is blank`,
          rootCause:
            'The host can talk on the local subnet only. DHCP may have omitted option 3, or a static address is missing its gateway.',
          steps: [
            'Compare this adapter with a working clinic PC on the same VLAN.',
            'Renew DHCP or correct the static gateway to the clinic SVI.',
            'Ping the gateway, then a DNS server, then the EHR host.',
          ],
          commands: ['ipconfig /all', 'route print', 'ping <expected-gateway>'],
        },
        findings.length,
      ),
    )
  }

  if (/DNS Servers[.\s]*:\s*$/im.test(text) || /DNS Servers[.\s]*:\s+$/im.test(text) || dnsBlock.trim() === '0.0.0.0') {
    findings.push(
      finding(
        {
          severity: 'warning',
          title: 'DNS servers missing or invalid',
          evidence: dnsBlock.trim() ? `DNS Servers: ${dnsBlock.trim()}` : 'No DNS servers listed',
          rootCause:
            'Name resolution will fail even if ping-by-IP works. Clinic apps that use hostnames will look "down".',
          steps: [
            'Confirm DHCP option 6 or the static DNS list points at clinic DNS resolvers.',
            'Flush the client cache after correcting DNS.',
            'Test nslookup for the EHR hostname.',
          ],
          commands: ['ipconfig /flushdns', 'nslookup ehr.med.local', 'ipconfig /all'],
        },
        findings.length,
      ),
    )
  }

  if (dhcp === 'No' && ipv4 && !ipv4.startsWith('169.254.')) {
    findings.push(
      finding(
        {
          severity: 'info',
          title: 'Adapter is statically addressed',
          evidence: `DHCP Enabled: No; IPv4 Address: ${ipv4}`,
          rootCause:
            'Static addressing is normal for some imaging devices, but a workstation with a stale static IP will fail after a VLAN change.',
          steps: [
            'Ask whether this device is supposed to be static.',
            'If it is a staff EUD, return it to DHCP unless a documented exception exists.',
          ],
          commands: ['ipconfig /all', 'Get-NetIPInterface'],
        },
        findings.length,
      ),
    )
  }

  if (findings.length === 0 && ipv4) {
    findings.push(
      finding(
        {
          severity: 'ok',
          title: 'Adapter addressing looks healthy',
          evidence: `IPv4 ${ipv4}; gateway ${gateway ?? 'n/a'}; DHCP ${dhcp ?? 'n/a'}`,
          rootCause: 'No APIPA, disconnect, or missing gateway was found in this ipconfig output.',
          steps: ['Continue with ping and DNS tests if the user still cannot reach clinic systems.'],
          commands: ['ping <gateway>', 'nslookup ehr.med.local'],
        },
        findings.length,
      ),
    )
  }

  return findings
}

function analyzePing(text: string): DiagnosticFinding[] {
  const findings: DiagnosticFinding[] = []
  const loss = text.match(/\((\d+)% loss\)/i)?.[1]
  const unreachable = /Destination host unreachable/i.test(text)
  const timedOut = /Request timed out/i.test(text)
  const replies = (text.match(/Reply from /gi) ?? []).length
  const target = text.match(/Pinging ([^\s]+) /i)?.[1]

  if (unreachable) {
    findings.push(
      finding(
        {
          severity: 'critical',
          title: 'Destination host unreachable',
          evidence: target ? `Pinging ${target}` : 'Destination host unreachable',
          rootCause:
            'The local stack has no route to the target. Check the default gateway, VLAN, or a down next hop.',
          steps: [
            'Ping the default gateway first.',
            'If the gateway fails, treat this as a local link or DHCP problem.',
            'If the gateway replies, escalate the path beyond the clinic router.',
          ],
          commands: ['ipconfig /all', 'ping <gateway>', 'tracert <target>'],
        },
        findings.length,
      ),
    )
  } else if (loss && Number(loss) === 100) {
    findings.push(
      finding(
        {
          severity: 'critical',
          title: '100% packet loss',
          evidence: `${loss}% loss${target ? ` to ${target}` : ''}`,
          rootCause:
            'No echo replies returned. The target may be down, blocked by ACL, or unreachable from this VLAN.',
          steps: [
            'Ping a second target on the same subnet to separate host vs path failure.',
            'Confirm Windows Firewall or a clinic ACL is not blocking ICMP during testing.',
            'Document source, destination, and time for the network team.',
          ],
          commands: ['ping <gateway>', 'ping <target>', 'tracert <target>'],
        },
        findings.length,
      ),
    )
  } else if ((loss && Number(loss) > 0) || timedOut) {
    findings.push(
      finding(
        {
          severity: 'warning',
          title: 'Intermittent ping loss',
          evidence: `${loss ?? 'some'}% loss; timeouts present: ${timedOut ? 'yes' : 'no'}`,
          rootCause:
            'The path is up but unstable. Suspect a bad cable, duplex mismatch, Wi-Fi interference, or an overloaded clinic uplink.',
          steps: [
            'Move the PC to a known-good jack and retest.',
            'Check NIC error counters and switch port errors.',
            'If loss continues, capture a tracert and notify network operations.',
          ],
          commands: ['ping -n 20 <target>', 'Get-NetAdapterStatistics', 'tracert <target>'],
        },
        findings.length,
      ),
    )
  } else if (replies > 0) {
    findings.push(
      finding(
        {
          severity: 'ok',
          title: 'Ping replies received',
          evidence: `${replies} replies${target ? ` from path to ${target}` : ''}`,
          rootCause: 'Basic IP reachability succeeded for this target.',
          steps: ['If the app still fails, test DNS and the application port next.'],
          commands: ['nslookup <hostname>', 'Test-NetConnection <host> -Port 443'],
        },
        findings.length,
      ),
    )
  }

  return findings
}

function analyzeTracert(text: string): DiagnosticFinding[] {
  const findings: DiagnosticFinding[] = []
  const hops = text.split('\n').filter((line) => /^\s*\d+/.test(line))
  const timeoutHops = hops.filter((line) => /\*\s+\*\s+\*/.test(line) || /Request timed out/i.test(line))
  const lastHop = hops.at(-1)

  if (timeoutHops.length >= 3) {
    findings.push(
      finding(
        {
          severity: 'critical',
          title: 'Trace stops with repeated timeouts',
          evidence: `${timeoutHops.length} hops timed out; last recorded hop: ${lastHop?.trim() ?? 'none'}`,
          rootCause:
            'Packets leave the clinic but die on a later hop, or a firewall is dropping ICMP after a certain point.',
          steps: [
            'Note the last responding hop and the destination.',
            'Confirm other clinic PCs can reach the same destination.',
            'Send the tracert to network operations with ticket number and time.',
          ],
          commands: ['tracert -d <target>', 'pathping <target>'],
        },
        findings.length,
      ),
    )
  } else if (hops.length > 0) {
    findings.push(
      finding(
        {
          severity: timeoutHops.length ? 'warning' : 'ok',
          title: timeoutHops.length ? 'Trace completed with some silent hops' : 'Trace reached a final hop',
          evidence: `${hops.length} hops recorded; silent hops: ${timeoutHops.length}`,
          rootCause: timeoutHops.length
            ? 'Some routers do not answer ICMP. A few silent hops are common if the destination still replies.'
            : 'The path completed without a long timeout streak.',
          steps: ['Compare with ping results and the application error before escalating.'],
          commands: ['ping <target>', 'tracert <target>'],
        },
        findings.length,
      ),
    )
  }

  return findings
}

function analyzeEventLog(text: string): DiagnosticFinding[] {
  const findings: DiagnosticFinding[] = []

  if (/\b4740\b/.test(text) || /account was locked/i.test(text)) {
    findings.push(
      finding(
        {
          severity: 'warning',
          title: 'Account lockout (Event 4740)',
          evidence: 'Security log shows a lockout event.',
          rootCause:
            'Repeated bad passwords, a stale mapped drive, or a phone with an old password locked the domain account.',
          steps: [
            'Verify the caller with the clinic identity checklist before unlocking.',
            'Ask about phones, saved RDP sessions, and recently changed passwords.',
            'Unlock, then watch for another 4740 within a few minutes.',
          ],
          commands: [
            'Search-ADAccount -LockedOut | Format-Table Name, LockedOut',
            'Unlock-ADAccount -Identity <sam>',
            'Get-WinEvent -FilterHashtable @{LogName="Security"; Id=4740} -MaxEvents 10',
          ],
        },
        findings.length,
      ),
    )
  }

  if (/\b4625\b/.test(text) || /logon failure/i.test(text)) {
    findings.push(
      finding(
        {
          severity: 'warning',
          title: 'Failed logons (Event 4625)',
          evidence: 'One or more failed authentication events are present.',
          rootCause:
            'The user, a service, or a second device is presenting the wrong password or an expired credential.',
          steps: [
            'Check Status and Sub Status codes if present (bad password vs disabled vs locked).',
            'Confirm the workstation can reach a domain controller.',
            'Reset only after identity proofing and a lockout source check.',
          ],
          commands: [
            'Get-WinEvent -FilterHashtable @{LogName="Security"; Id=4625} -MaxEvents 15',
            'nltest /dsgetdc:med.local',
          ],
        },
        findings.length,
      ),
    )
  }

  if (/\b(41|6008)\b/.test(text) || /kernel-power/i.test(text)) {
    findings.push(
      finding(
        {
          severity: 'warning',
          title: 'Unexpected shutdown or Kernel-Power event',
          evidence: 'Event 41 / 6008 or Kernel-Power text found.',
          rootCause:
            'The workstation lost power or hung. Check the power brick, dock, and disk health before reimaging.',
          steps: [
            'Ask whether the clinic lost power or the dock was bumped.',
            'Review disk and WHEA errors around the same timestamp.',
            'If the device repeats dirty shutdowns, swap hardware.',
          ],
          commands: [
            'Get-WinEvent -FilterHashtable @{LogName="System"; Id=41,6008} -MaxEvents 10',
            'chkdsk C: /scan',
          ],
        },
        findings.length,
      ),
    )
  }

  if (/disk|storahci|ntfs/i.test(text) && /(error|warning|bad block|reset)/i.test(text)) {
    findings.push(
      finding(
        {
          severity: 'critical',
          title: 'Storage errors in the event log',
          evidence: 'Disk / NTFS / storage controller errors detected.',
          rootCause:
            'A failing drive or cable can freeze the workstation and corrupt clinic apps.',
          steps: [
            'Back up any local user files that are still readable.',
            'Check SMART / disk health and free space.',
            'Replace the EUD if errors continue after a cable/dock check.',
          ],
          commands: ['Get-PhysicalDisk | Format-Table FriendlyName, HealthStatus, OperationalStatus', 'wmic diskdrive get status'],
        },
        findings.length,
      ),
    )
  }

  if (findings.length === 0) {
    findings.push(
      finding(
        {
          severity: 'info',
          title: 'No high-signal lockout, crash, or disk events matched',
          evidence: 'The analyzer did not find Event 4740, 4625, 41, 6008, or disk error keywords.',
          rootCause: 'The pasted log may be incomplete or unrelated to the user symptom.',
          steps: ['Ask for the timeframe and export System + Security logs around the incident.'],
          commands: ['Get-WinEvent -LogName System -MaxEvents 50'],
        },
        findings.length,
      ),
    )
  }

  return findings
}

export function analyzeDiagnosticLog(raw: string): AnalyzerResult {
  const text = raw.trim()
  if (!text) {
    return {
      logType: 'empty',
      summary: 'Paste a log or load a sample before running the analyzer.',
      findings: [],
    }
  }

  const logType = detectLogType(text)
  let findings: DiagnosticFinding[] = []

  if (logType === 'ipconfig /all') findings = analyzeIpconfig(text)
  else if (logType === 'ping') findings = analyzePing(text)
  else if (logType === 'tracert') findings = analyzeTracert(text)
  else if (logType === 'event log') findings = analyzeEventLog(text)
  else {
    findings = [
      ...analyzeIpconfig(text),
      ...analyzePing(text),
      ...analyzeTracert(text),
      ...analyzeEventLog(text),
    ]
    if (findings.length === 0) {
      findings = [
        finding(
          {
            severity: 'info',
            title: 'Unrecognized log format',
            evidence: 'The paste did not match ipconfig, ping, tracert, or common event IDs.',
            rootCause: 'The analyzer needs recognizable Windows diagnostic output.',
            steps: ['Load one of the sample logs or paste ipconfig /all, ping, tracert, or event text.'],
            commands: ['ipconfig /all', 'ping <gateway>', 'tracert <target>'],
          },
          0,
        ),
      ]
    }
  }

  const critical = findings.filter((item) => item.severity === 'critical').length
  const warning = findings.filter((item) => item.severity === 'warning').length
  const summary =
    critical > 0
      ? `${critical} critical finding${critical === 1 ? '' : 's'}. Start with link, address, or hardware before application troubleshooting.`
      : warning > 0
        ? `${warning} warning${warning === 1 ? '' : 's'}. The path is partly working, so isolate the failing layer next.`
        : 'No critical faults detected in this sample. Continue with the next layer if the user is still blocked.'

  return { logType, summary, findings }
}
