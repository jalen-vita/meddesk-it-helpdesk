import type { DecisionTree } from '../types'

export const DECISION_TREES: DecisionTree[] = [
  {
    id: 'apipa',
    title: 'No network / APIPA 169.254.x.x',
    symptom: 'User cannot open EHR; ipconfig shows 169.254.x.x',
    startId: 'link',
    nodes: {
      link: {
        id: 'link',
        prompt: 'Is the NIC link light on, and does ipconfig show Media connected?',
        detail: 'Start at Layer 1. DHCP cannot work on a dead jack or disabled adapter.',
        yes: 'apipa',
        no: 'cable',
      },
      cable: {
        id: 'cable',
        prompt: 'After reseating the cable and trying a known-good jack, is the link up?',
        yes: 'apipa',
        no: 'hardware',
      },
      hardware: {
        id: 'hardware',
        prompt: 'Hardware path failed',
        outcome: {
          title: 'Treat as a physical EUD / jack failure',
          cause: 'No Ethernet link. The PC never reaches DHCP.',
          actions: [
            'Swap the patch cable and document the wall-jack ID.',
            'Test a spare USB NIC if the onboard adapter stays down.',
            'Open a facilities/network jack ticket if two devices fail on the same port.',
          ],
          customerScript:
            'Your computer is not seeing a live network cable. I am checking the jack and cable first so we do not chase software on a disconnected PC.',
        },
      },
      apipa: {
        id: 'apipa',
        prompt: 'Does ipconfig still show 169.254.x.x after ipconfig /renew?',
        yes: 'dhcp',
        no: 'gateway',
      },
      dhcp: {
        id: 'dhcp',
        prompt: 'DHCP path failed',
        outcome: {
          title: 'DHCP offer is missing',
          cause: 'The client is on APIPA because no DHCP server answered on this VLAN.',
          actions: [
            'Compare VLAN and switch port with a working neighbor PC.',
            'Check DHCP scope exhaustion and helper/relay configuration.',
            'Keep the user on a loaner EUD if clinic work cannot wait.',
          ],
          customerScript:
            'The PC is powered on, but it never received a clinic network address. I am checking DHCP and the switch port, and I can set you up on a spare workstation if needed.',
        },
      },
      gateway: {
        id: 'gateway',
        prompt: 'Can the PC ping its default gateway?',
        yes: 'dns',
        no: 'local',
      },
      local: {
        id: 'local',
        prompt: 'Gateway ping failed',
        outcome: {
          title: 'Local subnet or gateway problem',
          cause: 'The PC has an address but cannot reach the clinic router.',
          actions: [
            'Verify mask and gateway match the VLAN.',
            'Check for a duplicate IP.',
            'Escalate to network if multiple PCs on the same switch fail.',
          ],
          customerScript:
            'Your computer has an address, but it cannot reach the clinic router. I am checking the local network path now.',
        },
      },
      dns: {
        id: 'dns',
        prompt: 'Gateway is reachable',
        outcome: {
          title: 'Move on to DNS and application tests',
          cause: 'Link, DHCP, and gateway look healthy.',
          actions: [
            'Run nslookup for the EHR hostname.',
            'If names fail, follow the DNS Failure tree.',
          ],
          customerScript:
            'The network cable and clinic address look good. Next I will check name lookup, which is what the EHR uses to find its server.',
        },
      },
    },
  },
  {
    id: 'dns',
    title: 'DNS Failure',
    symptom: 'Ping by IP works; clinic apps and hostnames fail',
    startId: 'ipPing',
    nodes: {
      ipPing: {
        id: 'ipPing',
        prompt: 'Can the PC ping the EHR server by IP address?',
        yes: 'nslookup',
        no: 'routing',
      },
      routing: {
        id: 'routing',
        prompt: 'IP path failed',
        outcome: {
          title: 'This is not only DNS',
          cause: 'The host cannot reach the server even by IP.',
          actions: [
            'Check gateway, VPN, and routing before changing DNS.',
            'Run tracert to the server IP.',
          ],
          customerScript:
            'The computer cannot reach the server by address, so this is bigger than a name lookup. I am tracing the network path next.',
        },
      },
      nslookup: {
        id: 'nslookup',
        prompt: 'Does nslookup ehr.med.local return the expected clinic address?',
        yes: 'app',
        no: 'servers',
      },
      servers: {
        id: 'servers',
        prompt: 'Are the adapter DNS servers the clinic DNS resolvers (not blank, not 8.8.8.8 on a clinic VLAN)?',
        yes: 'resolver',
        no: 'fixDns',
      },
      fixDns: {
        id: 'fixDns',
        prompt: 'Client DNS is wrong',
        outcome: {
          title: 'Correct client DNS settings',
          cause: 'The NIC is not using hospital resolvers.',
          actions: [
            'Renew DHCP or restore the documented static DNS pair.',
            'Flush the cache and retest nslookup.',
          ],
          customerScript:
            'Your computer was asking the wrong directory for server names. I am pointing it back at the hospital DNS servers.',
        },
      },
      resolver: {
        id: 'resolver',
        prompt: 'Resolver path failed',
        outcome: {
          title: 'Hospital DNS did not answer correctly',
          cause: 'Client settings look right, but lookup still fails.',
          actions: [
            'Test a second clinic PC.',
            'If many users fail, escalate to DNS/AD owners with the query name and time.',
          ],
          customerScript:
            'Your settings look correct, but the hospital name service is not answering. I am checking whether other clinics see the same thing.',
        },
      },
      app: {
        id: 'app',
        prompt: 'Name lookup works',
        outcome: {
          title: 'DNS is healthy — check the application',
          cause: 'The hostname resolves. The remaining fault is likely app, cert, or account related.',
          actions: [
            'Confirm the user can sign in and the app service is running.',
            'Capture the exact on-screen error without recording patient identifiers.',
          ],
          customerScript:
            'Name lookup is working. I will check the application and your sign-in next.',
        },
      },
    },
  },
  {
    id: 'slow',
    title: 'Slow Workstation / High Disk',
    symptom: 'Clinic PC freezes, disk light stays solid, apps take minutes to open',
    startId: 'space',
    nodes: {
      space: {
        id: 'space',
        prompt: 'Is free space on C: under 10% or is Disk usage stuck near 100% in Task Manager?',
        yes: 'cleanup',
        no: 'cpu',
      },
      cleanup: {
        id: 'cleanup',
        prompt: 'After clearing temp files and confirming Windows Update is not mid-install, is the disk still pegged?',
        yes: 'health',
        no: 'recovered',
      },
      recovered: {
        id: 'recovered',
        prompt: 'Performance recovered',
        outcome: {
          title: 'Disk pressure caused the slowdown',
          cause: 'Low free space or a temporary update/scan saturated the drive.',
          actions: [
            'Leave at least 15% free space.',
            'Schedule updates outside clinic peaks.',
            'Document the cleanup on the ticket.',
          ],
          customerScript:
            'The hard drive was full, which makes every click wait. I cleaned safe temporary files and the PC should feel normal again.',
        },
      },
      health: {
        id: 'health',
        prompt: 'Disk health failed',
        outcome: {
          title: 'Suspect failing storage or a runaway process',
          cause: 'Disk stays saturated after basic cleanup.',
          actions: [
            'Check SMART / Get-PhysicalDisk health.',
            'Identify the top disk process without opening patient files.',
            'Replace the EUD if health is Warning/Unhealthy.',
          ],
          customerScript:
            'The drive is still maxed out after cleanup. I am checking disk health and may swap this workstation so you can keep seeing patients.',
        },
      },
      cpu: {
        id: 'cpu',
        prompt: 'Is CPU or RAM the bottleneck instead of disk?',
        yes: 'process',
        no: 'profile',
      },
      process: {
        id: 'process',
        prompt: 'Resource bottleneck found',
        outcome: {
          title: 'Isolate the heavy process',
          cause: 'CPU or memory pressure is slowing the session.',
          actions: [
            'Restart the stuck clinic app first.',
            'Reboot if memory stays exhausted.',
            'If the device is undersized for imaging or Dragon, request a hardware refresh.',
          ],
          customerScript:
            'The computer is overloaded, not offline. I will restart the heavy program and confirm you can chart again.',
        },
      },
      profile: {
        id: 'profile',
        prompt: 'No obvious resource spike',
        outcome: {
          title: 'Check profile, network home drive, or pending reboot',
          cause: 'Slow logon with normal Task Manager often points at a profile or mapped drive delay.',
          actions: [
            'Test a second user on the same PC.',
            'Check pending reboot and Group Policy delay.',
          ],
          customerScript:
            'The hardware looks calm. I am checking your Windows profile and clinic drive mappings next.',
        },
      },
    },
  },
  {
    id: 'printer',
    title: 'Network Printer Offline',
    symptom: 'Clinic cannot print wristbands, labels, or after-visit summaries',
    startId: 'power',
    nodes: {
      power: {
        id: 'power',
        prompt: 'Is the printer powered on, with paper/toner, and showing Ready (no jam light)?',
        yes: 'printerIp',
        no: 'physical',
      },
      physical: {
        id: 'physical',
        prompt: 'Printer is not ready',
        outcome: {
          title: 'Clear the physical printer fault first',
          cause: 'Offline is often a jam, empty tray, or sleep/error state.',
          actions: [
            'Clear the jam path and reseat trays.',
            'Print a configuration page from the panel.',
          ],
          customerScript:
            'The printer itself is not ready. I am clearing the device error before I change any computer settings.',
        },
      },
      printerIp: {
        id: 'printerIp',
        prompt: 'Can a clinic PC ping the printer IP from the configuration page?',
        yes: 'queue',
        no: 'printerNet',
      },
      printerNet: {
        id: 'printerNet',
        prompt: 'Printer is unreachable',
        outcome: {
          title: 'Printer network path is down',
          cause: 'The printer lost DHCP, has a bad cable, or is on the wrong VLAN.',
          actions: [
            'Check the printer NIC lights and cable.',
            'Renew or restore the reserved clinic address.',
            'Confirm the print server can reach the same IP.',
          ],
          customerScript:
            'The printer is on, but the network cannot see it. I am checking its cable and address.',
        },
      },
      queue: {
        id: 'queue',
        prompt: 'Is the Windows queue paused, offline, or pointing at an old port?',
        yes: 'fixQueue',
        no: 'driver',
      },
      fixQueue: {
        id: 'fixQueue',
        prompt: 'Queue or port is wrong',
        outcome: {
          title: 'Repair the workstation print queue',
          cause: 'The device is reachable, but this PC is sending jobs to a stale queue.',
          actions: [
            'Resume the queue and clear stuck jobs that do not contain PHI printouts left in the tray.',
            'Point the port at the current printer IP or print server share.',
          ],
          customerScript:
            'The printer is online. This computer was sending jobs to an old queue, and I am reconnecting it.',
        },
      },
      driver: {
        id: 'driver',
        prompt: 'Queue looks correct',
        outcome: {
          title: 'Check driver, permissions, and a test page',
          cause: 'Path and queue look healthy. Remaining issues are driver or rights.',
          actions: [
            'Print a Windows test page.',
            'Confirm the user is in GG-Clinic-Print.',
            'Reinstall the approved driver if the test page fails.',
          ],
          customerScript:
            'I will send a test page and confirm your account is allowed to use this clinic printer.',
        },
      },
    },
  },
  {
    id: 'lockout',
    title: 'Account Lockout',
    symptom: 'Staff cannot sign in; message says the account is locked',
    startId: 'identity',
    nodes: {
      identity: {
        id: 'identity',
        prompt: 'Have you verified the caller with the clinic identity checklist (name, clinic, supervisor callback if needed)?',
        detail: 'Never unlock or reset from an unverified chat or email.',
        yes: 'source',
        no: 'verify',
      },
      verify: {
        id: 'verify',
        prompt: 'Identity not verified',
        outcome: {
          title: 'Stop and verify identity',
          cause: 'Account actions without proofing are a security incident risk.',
          actions: [
            'Call the clinic desk or supervisor on a known number.',
            'Do not unlock from email alone.',
          ],
          customerScript:
            'I need to confirm I am speaking with the account owner before I unlock anything. I will call the clinic desk on the published number.',
        },
      },
      source: {
        id: 'source',
        prompt: 'Does Event 4740 or the user report a phone, saved session, or second PC still using the old password?',
        yes: 'stale',
        no: 'unlock',
      },
      stale: {
        id: 'stale',
        prompt: 'Stale credential source found',
        outcome: {
          title: 'Clear the bad password source, then unlock',
          cause: 'A phone or second device is locking the account again.',
          actions: [
            'Update or remove the saved password on the second device.',
            'Unlock once, then watch for a repeat 4740.',
            'Reset only if the user does not know the current password.',
          ],
          customerScript:
            'Your account locked because another device kept trying an old password. Please update that device, then I will unlock you and stay on the line while you sign in.',
        },
      },
      unlock: {
        id: 'unlock',
        prompt: 'No second source found',
        outcome: {
          title: 'Unlock and confirm a clean sign-in',
          cause: 'Likely mistyped password or Caps Lock during a busy clinic moment.',
          actions: [
            'Unlock-ADAccount after identity proofing.',
            'Have the user sign in while you watch for another lockout.',
            'Record the action in the audit log. Never write the password in the ticket.',
          ],
          customerScript:
            'I verified your identity and unlocked the account. Please try your current password once, slowly. If it fails I will reset it and you will choose a new one at next sign-in.',
        },
      },
    },
  },
]
