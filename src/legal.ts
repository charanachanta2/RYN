// Privacy Policy and Terms and Conditions shown inside RYN (Help menu, Settings, first launch).
// Bump LEGAL_VERSION whenever either text changes in a way users should re-accept.
//
// NOTE FOR THE PUBLISHER: this text describes what RYN really does in this version, but it is a
// plain-language template, not legal advice. Have a lawyer review it before you distribute RYN publicly,
// and fill in the contact details below.
export const LEGAL_VERSION="2026-12-06";
export const LEGAL_UPDATED="6 December 2026";
export const CONTACT_URL="https://github.com/charanachanta2/RYN/issues"; // where people can reach you
export const PRODUCT="RYN";

export type Block={h:string;p?:string[];ul?:string[]};
export type LegalDoc={title:string;intro:string;blocks:Block[]};

export const PRIVACY:LegalDoc={
  title:"Privacy Policy",
  intro:`${PRODUCT} is a desktop code editor that works on your computer. This policy explains what ${PRODUCT} stores, what leaves your computer and when. Last updated ${LEGAL_UPDATED}.`,
  blocks:[
    {h:"The short version",ul:[
      "Your code and files stay on your computer. RYN has no RYN server and does not upload your projects.",
      "RYN has no analytics, advertising or tracking, and it does not collect usage data about you.",
      "You can use RYN fully without signing in. Signing in is only offered inside the LocalGPT panel, and only if you choose to use it.",
      "Badges, streaks and levels are calculated and stored on your computer only."
    ]},
    {h:"What RYN stores on your computer",p:["RYN keeps the following in its own data folder on your computer (shown under Settings, “App data”):"],ul:[
      "Preferences: theme, editor settings, auto save choice and similar options.",
      "Your last session: the folder paths you had open, the names of open tabs, recent folders and window size, so RYN can reopen where you left off. File contents are not copied into this record.",
      "Progress: how many minutes you were active each day, character and save counts, languages used, themes tried, a one-way fingerprint of each folder you open (so it can count different folders, never their names) and the badges you unlocked. It contains no code, file names or file contents.",
      "Secrets you enter: your Anthropic API key, LocalGPT API key and LocalGPT sign-in token are encrypted with your operating system’s secure storage where it is available. The MCP access token is stored in the app’s data folder.",
      "Backups: when an AI assistant changes files in your project, RYN keeps a copy of the previous version so you can undo. These stay on your computer.",
      "Background photos you add are saved inside the app’s data folder.",
      "If you turn on the MCP server or sign in, RYN writes a small shared file (in a folder named .ekyra in your home folder) containing the local address of the MCP server and your LocalGPT username, so other LocalGPT apps on the same computer can find RYN. It never contains passwords or tokens."
    ]},
    {h:"What can leave your computer",p:["Only the features below send data, and only when you use them:"],ul:[
      "Claude panel: your messages, and any files or command output Claude reads to help you, are sent to Anthropic using your own API key. Anthropic’s terms and privacy policy apply to that data, and usage is billed to your Anthropic account.",
      "LocalGPT panel: what you type is sent to the LocalGPT address you configure (by default, a program on your own computer). The panel cannot see your files. If you point it at another computer, that computer receives your questions.",
      "LocalGPT sign-in: your username and password are sent to the LocalGPT address you enter, to obtain a sign-in token. RYN stores the token, not the password.",
      "MCP server (off by default): when you enable it, AI apps that you connect (for example Claude Desktop, ChatGPT or Codex) can read your open folder and, if you allow it, change files or run commands you approve. The server only listens on your own computer (127.0.0.1) and requires a secret token. What those apps do with the data is governed by their own policies.",
      "Live Server: serves the folder you choose on 127.0.0.1 only, so other devices on your network cannot reach it. Console messages from the preview page are shown inside RYN.",
      "Links you click open in your default web browser."
    ]},
    {h:"Terminal and commands",p:["The built-in terminal runs commands on your computer with your user permissions. RYN does not monitor or record what you type there."]},
    {h:"Sharing",p:["RYN does not sell or share your information. We do not receive it in the first place, so there is nothing for us to sell or share."]},
    {h:"Your choices and control",ul:[
      "Reset progress: Settings → Privacy & data lets you erase your badges and activity history.",
      "Forget last session: Settings → Privacy & data clears the remembered folder, tabs and recent folders.",
      "Remove keys and sign-in: remove API keys in the Claude and LocalGPT panels and sign out in the LocalGPT panel.",
      "Delete everything: uninstall RYN and delete its data folder (Settings → “App data”) and the .ekyra folder in your home folder."
    ]},
    {h:"Children",p:[`${PRODUCT} is a general-purpose developer tool and is not directed at children under 13. Do not use it to collect information from children.`]},
    {h:"Security",p:["Secrets are encrypted where your operating system supports it, local servers only accept connections from your own computer and require a token, and AI file changes need the permissions you grant. No software is perfectly secure, so keep your computer and tokens private."]},
    {h:"Changes",p:["If this policy changes in a way that matters, the version number changes and RYN asks you to review it again the next time it starts."]},
    {h:"Contact",p:[`Questions or requests: ${CONTACT_URL}`]}
  ]
};

export const TERMS:LegalDoc={
  title:"Terms and Conditions",
  intro:`These terms apply when you install or use ${PRODUCT}. By clicking “I agree” or by using ${PRODUCT}, you accept them. If you do not agree, do not use ${PRODUCT}. Last updated ${LEGAL_UPDATED}.`,
  blocks:[
    {h:"1. Using RYN",p:[`You may install and use ${PRODUCT} on your own computers for personal or professional development work, as permitted by the licence that comes with the software. You are responsible for how you use it and for following the laws that apply to you.`]},
    {h:"2. Your code and content",p:[`Your projects belong to you. ${PRODUCT} does not claim any rights to your files, code or other content. You are responsible for backing up your work. Features such as auto save, restore and AI file changes help, but they are not a substitute for backups.`]},
    {h:"3. AI features",ul:[
      "AI output can be wrong, insecure, incomplete or copied from other sources. Always review code before you run, ship or rely on it.",
      "The Claude panel uses your own Anthropic account and key. You are responsible for its cost and for following Anthropic’s terms.",
      "The MCP server lets AI apps that you connect read and, if you allow it, change your files or request commands. You choose what they may do. Only enable permissions you are comfortable with, review commands before approving them, and keep your access token private.",
      "LocalGPT and other AI services are provided by their own makers under their own terms."
    ]},
    {h:"4. Accounts",p:["You do not need an account to use RYN. Signing in with a LocalGPT account is optional, happens only in the LocalGPT panel and is handled by LocalGPT. Keep your credentials secure and do not share them."]},
    {h:"5. Badges, streaks and levels",p:["Badges, streaks, levels and points are for fun and motivation. They have no monetary value, cannot be transferred and are calculated on your computer, so they may change or reset if the app’s data is removed or the rules are updated."]},
    {h:"6. Acceptable use",p:["Do not use RYN to break the law, to infringe other people’s rights, to build or distribute malware, to attack systems you do not own or have permission to test, or to harm others. Do not attempt to bypass the permission prompts built into RYN."]},
    {h:"7. Live Server and the terminal",p:["The Live Server and terminal give programs on your computer the ability to serve files and run commands. You are responsible for what you run and for the files you choose to serve. Do not serve folders that contain secrets."]},
    {h:"8. Third-party software and services",p:[`${PRODUCT} is built with open-source components (such as Electron, Monaco Editor, React and xterm.js) that are provided under their own licences, and it can connect to third-party services. Those are not under our control, and their terms apply to your use of them.`]},
    {h:"9. No warranty",p:[`${PRODUCT} is provided “as is” and “as available”, without warranties of any kind, express or implied, including fitness for a particular purpose, reliability, uninterrupted or error-free operation, and non-infringement.`]},
    {h:"10. Limitation of liability",p:["To the fullest extent permitted by law, the authors and contributors of RYN are not liable for any indirect, incidental, special, consequential or punitive damages, or for loss of data, profits, or business, arising from your use of RYN or of AI output, even if they were told such loss was possible. Nothing in these terms limits liability that cannot be limited by law."]},
    {h:"11. Changes and ending",p:["These terms may be updated. When they change in a way that matters, the version changes and RYN asks you to review them again. You can stop using RYN at any time by uninstalling it. Sections that by their nature should survive (such as 9 and 10) continue to apply afterwards."]},
    {h:"12. Governing law",p:["These terms are governed by the laws of the place where the publisher of RYN is based, and disputes are handled by the courts there, unless mandatory consumer law where you live says otherwise."]},
    {h:"13. Contact",p:[`Questions about these terms: ${CONTACT_URL}`]}
  ]
};
