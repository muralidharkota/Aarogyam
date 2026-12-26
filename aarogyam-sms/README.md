# AAROGYAM + automatic SMS (MSG91)

## 1. MSG91 setup (one time)
1. Create an account at msg91.com and complete KYC.
2. Register your hospital as an entity on a DLT portal (Jio, Airtel, Vi, etc.) and get a 6-letter sender ID approved (e.g. AAROGM).
3. Register this template on DLT and add it as a Flow in MSG91 (SMS > Templates). Use ##VAR1## to ##VAR4## exactly:

   Hello ##VAR1##, welcome to AAROGYAM Hospital. Your Patient ID is ##VAR2##. Doctor: ##VAR3##. Slot: ##VAR4##. Please carry this ID on every visit.

   VAR1 = patient name, VAR2 = patient ID, VAR3 = doctor, VAR4 = date, time and token.
   Keep each variable limit at 30 characters (the server cuts values to 30).
4. Copy your Authkey (Dashboard > API) and the Template ID of the flow.

## 2. Run
    cp .env.example .env     # then fill in the values
    node server.js           # Node 18 or newer, no install needed
Open http://localhost:3000 and sign in with APP_USER / APP_PASS.

## 3. How it behaves
- Saving a patient or confirming an appointment sends the SMS automatically.
- If the server or MSG91 fails, the message box opens so staff can send by SMS/WhatsApp manually.
- The "Message" button in the Patients list opens the box; "Send now" re-sends by MSG91.

## 4. Going live
Host on any small Node server (VPS, Render, Railway) behind HTTPS. The login is required because anyone reaching the page could otherwise send SMS from your account.

Note: patient records are still saved in each browser (localStorage), not in a shared database.
