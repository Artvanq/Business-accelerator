# Business OS Gmail approvals

1. In the Chrome profile where the mailbox is signed in, open `chrome://extensions`.
2. Enable Developer mode and choose **Load unpacked**. Select this `chrome-gmail` folder.
3. In the signed-in Gmail tab, open the Chrome extensions menu and click **Business OS – Gmail approvals**. Business OS must be running at `http://127.0.0.1:4173`.

The extension checks for replies to pending applications every five minutes while Chrome is running. It uses a background search tab and passes only matched publication URLs and prospect IDs to the local Business OS server. If Gmail requests sign-in, the extension leaves the corresponding tab open. Click the extension again from the mailbox tab to retry immediately.
