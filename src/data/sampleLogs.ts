export interface SampleLog {
  id: string
  label: string
  logType: string
  content: string
}

export const SAMPLE_LOGS: SampleLog[] = [
  {
    id: 'ipconfig-apipa',
    label: 'ipconfig /all — Radiology APIPA',
    logType: 'ipconfig /all',
    content: `Windows IP Configuration

   Host Name . . . . . . . . . . . . : EACH-RAD-WS14
   Primary Dns Suffix  . . . . . . . : each.med
   Node Type . . . . . . . . . . . . : Hybrid
   IP Routing Enabled. . . . . . . . : No
   WINS Proxy Enabled. . . . . . . . : No
   DNS Suffix Search List. . . . . . : each.med

Ethernet adapter Ethernet:

   Connection-specific DNS Suffix  . : 
   Description . . . . . . . . . . . : Intel(R) Ethernet Connection
   Physical Address. . . . . . . . . : 00-1A-2B-3C-4D-5E
   DHCP Enabled. . . . . . . . . . . : Yes
   Autoconfiguration Enabled . . . . : Yes
   Autoconfiguration IPv4 Address. . : 169.254.88.21
   Subnet Mask . . . . . . . . . . . : 255.255.0.0
   Default Gateway . . . . . . . . . : 
   DHCPv4 Server . . . . . . . . . . : 
   DNS Servers . . . . . . . . . . . : 
   NetBIOS over Tcpip. . . . . . . . : Enabled
`,
  },
  {
    id: 'ipconfig-healthy',
    label: 'ipconfig /all — healthy clinic PC',
    logType: 'ipconfig /all',
    content: `Windows IP Configuration

   Host Name . . . . . . . . . . . . : EACH-PC-CL4-07
   Primary Dns Suffix  . . . . . . . : each.med

Ethernet adapter Ethernet:

   Description . . . . . . . . . . . : Intel(R) Ethernet Connection
   Physical Address. . . . . . . . . : 00-1A-2B-3C-4D-70
   DHCP Enabled. . . . . . . . . . . : Yes
   IPv4 Address. . . . . . . . . . . : 10.40.14.87
   Subnet Mask . . . . . . . . . . . : 255.255.255.0
   Default Gateway . . . . . . . . . : 10.40.14.1
   DHCP Server . . . . . . . . . . . : 10.40.0.10
   DNS Servers . . . . . . . . . . . : 10.40.0.20
                                       10.40.0.21
`,
  },
  {
    id: 'ping-timeout',
    label: 'ping — gateway timeout',
    logType: 'ping',
    content: `Pinging 10.40.14.1 with 32 bytes of data:
Request timed out.
Request timed out.
Request timed out.
Request timed out.

Ping statistics for 10.40.14.1:
    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),
`,
  },
  {
    id: 'ping-ok',
    label: 'ping — EHR host reachable',
    logType: 'ping',
    content: `Pinging 10.40.8.25 with 32 bytes of data:
Reply from 10.40.8.25: bytes=32 time=1ms TTL=126
Reply from 10.40.8.25: bytes=32 time=1ms TTL=126
Reply from 10.40.8.25: bytes=32 time=2ms TTL=126
Reply from 10.40.8.25: bytes=32 time=1ms TTL=126

Ping statistics for 10.40.8.25:
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
Approximate round trip times in milli-seconds:
    Minimum = 1ms, Maximum = 2ms, Average = 1ms
`,
  },
  {
    id: 'tracert-fail',
    label: 'tracert — path dies after clinic edge',
    logType: 'tracert',
    content: `Tracing route to ehr.each.med [10.40.8.25]
over a maximum of 30 hops:

  1     1 ms     1 ms     1 ms  10.40.14.1
  2     2 ms     2 ms     2 ms  10.40.0.1
  3     *        *        *     Request timed out.
  4     *        *        *     Request timed out.
  5     *        *        *     Request timed out.
  6     *        *        *     Request timed out.

Trace complete.
`,
  },
  {
    id: 'event-lockout',
    label: 'Security log — account lockout',
    logType: 'event log',
    content: `Log Name: Security
Source: Microsoft-Windows-Security-Auditing
Event ID: 4740
Task Category: User Account Management
Keywords: Audit Success
Description:
A user account was locked out.

Subject:
	Security ID:		EACH\\DC01$
	Account Name:		DC01$
Account That Was Locked Out:
	Account Name:		jchen
	Account Domain:		EACH
Caller Computer Name:	EACH-PC-CL2-03

Log Name: Security
Event ID: 4625
Description:
An account failed to log on.
Logon Type: 2
Account Name: jchen
Failure Reason: Unknown user name or bad password.
`,
  },
  {
    id: 'event-disk',
    label: 'System log — disk and dirty shutdown',
    logType: 'event log',
    content: `Log Name: System
Source: Microsoft-Windows-Kernel-Power
Event ID: 41
Description:
The system has rebooted without cleanly shutting down first.

Log Name: System
Source: disk
Event ID: 153
Level: Warning
Description:
The IO operation at logical block address 0x84a21 for Disk 0 was retried.
The disk controller reset the device after repeated timeout errors.
`,
  },
]
