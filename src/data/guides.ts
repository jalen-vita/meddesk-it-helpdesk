import type { GuideArticle } from '../types'

export const GUIDES: GuideArticle[] = [
  {
    id: 'mfa-cac',
    title: 'MFA and CAC sign-in help',
    audience: 'All staff',
    minutes: 4,
    summary:
      'Use this when the computer asks for your CAC, PIN, or a second approval and you cannot get to the EHR.',
    steps: [
      'Leave the CAC in the reader until Windows finishes signing you in. Pulling it early cancels the logon.',
      'Enter the CAC PIN carefully. Three misses can lock the card. If that happens, stop and call the help desk.',
      'If a phone prompt appears, approve only a sign-in you just started. Deny anything you did not request.',
      'If the PIN works on another clinic PC, the first reader or USB port is the likely fault. Try a second port.',
      'Call the help desk if the card is locked, missing, or the certificate error stays on screen. Do not email a photo of the CAC.',
    ],
    tips: [
      'IT will never ask you to read your PIN or password over the phone.',
      'Keep the reader cable seated. A loose USB reader looks like a bad CAC.',
    ],
  },
  {
    id: 'hipaa-lock',
    title: 'Lock the workstation before you step away',
    audience: 'Clinical and admin staff',
    minutes: 2,
    summary:
      'An unlocked chart is a privacy incident waiting to happen. Locking takes one second and protects patients.',
    steps: [
      'Press Windows key + L every time you leave the keyboard, even for a short hallway question.',
      'Confirm the lock screen is showing before you turn away.',
      'Do not share your signed-in session with a coworker. Each person uses their own account.',
      'If you find a PC unlocked with a chart open, lock it and tell the clinic lead. Do not browse the chart.',
      'Report a possible privacy exposure to the help desk and Privacy Officer using the clinic process. Do not put patient details in chat.',
    ],
    tips: [
      'Screensavers are not a substitute for Windows + L.',
      'Turn the monitor away from waiting-room sight lines when you can.',
    ],
  },
  {
    id: 'phishing',
    title: 'How to report a suspicious email',
    audience: 'All staff',
    minutes: 3,
    summary:
      'Phishing often looks like a password reset, a shipping notice, or an urgent message from leadership. Report first, click never.',
    steps: [
      'Do not click links, open attachments, or reply.',
      'Use the Report Phish button if it is on the message. If it is missing, forward the message as an attachment to the security mailbox listed on the clinic poster.',
      'If you already clicked, disconnect from Wi-Fi or unplug Ethernet and call the help desk immediately.',
      'Tell the help desk what you clicked and when. You will not be in trouble for reporting quickly.',
      'Delete the message only after IT confirms it was captured.',
    ],
    tips: [
      'MedDesk IT will not ask you to “verify your account” from a personal email.',
      'Hover over links on a desktop to preview the real address before any click — and still do not click unexpected ones.',
    ],
  },
  {
    id: 'vpn',
    title: 'Reconnect the clinic VPN',
    audience: 'Remote and on-call staff',
    minutes: 5,
    summary:
      'Use this when you are off campus and the VPN client disconnects after sleep, Wi-Fi change, or CAC removal.',
    steps: [
      'Confirm home or hotel internet works by opening a public website.',
      'Insert the CAC and open the approved VPN client. Do not install a different VPN from a search result.',
      'Choose the clinic VPN gateway and sign in with your domain account plus MFA.',
      'If the client says the certificate is missing, reseat the CAC and restart the client once.',
      'If it still fails, reboot, try a phone hotspot, and call the help desk with the exact error text. Do not send screenshots that show patient data.',
    ],
    tips: [
      'Sleep mode often drops VPN. Reconnect before opening the EHR.',
      'A captive hotel Wi-Fi page must be accepted before VPN will start.',
    ],
  },
  {
    id: 'printer',
    title: 'Clinic printer says offline',
    audience: 'Nursing and front desk',
    minutes: 3,
    summary:
      'Most “offline” printers are jammed, asleep, or unplugged from the clinic network. Check the device before reprinting labels.',
    steps: [
      'Look at the printer panel. Clear a jam, close the door, and confirm paper is loaded.',
      'Print a configuration page from the panel if the menu allows it.',
      'If the panel is Ready, ask one coworker to print. If everyone fails, call the help desk.',
      'Do not leave wristbands or labels with patient names on the tray. Collect them or shred them.',
      'Tell the help desk the printer name on the label (for example MED-PRN-CL4-02) and the clinic.',
    ],
    tips: [
      'Restarting the PC rarely fixes a printer that is jammed.',
      'A spare printer may be available at the clinic desk during an outage.',
    ],
  },
]
