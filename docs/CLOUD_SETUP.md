# Switching on the cloud (Supabase)

This takes about 10 minutes. It's free and needs no card.

## 1. Make the project
1. Go to [supabase.com](https://supabase.com) and press **Start your project**. Sign in with GitHub.
2. Press **New project** and fill it in:
   - **Name:** `carenotes`
   - **Region:** Sydney (`ap-southeast-2`)
   - **Database password:** press **Generate**, then save it in your password manager. CareNotes doesn't need it.
3. Press **Create new project** and wait about 2 minutes.

## 2. Make the tables and privacy rules
1. In the left menu, open **SQL Editor** and press **New query**.
2. Paste everything from [`supabase/setup.sql`](../supabase/setup.sql) and press **Run**. It should say "Success. No rows returned".

## 3. Sign-in settings
1. Go to **Authentication**, then **Sign In / Providers**, then **Email**. Turn **Confirm email** off and press **Save**.
   - This is only while testing. Supabase's free email service only sends to your own address. Turn it back on when CCDAS sets up its own email sender.
2. Go to **Authentication**, then **URL Configuration**. Set **Site URL** to the app's link, for example `https://jayan-singha.github.io/my-website-folders/carenotes/`. Password-reset emails open this page.

## 4. Connect the app
1. Go to **Project Settings**, then **API Keys**. Copy the **Project URL** and the **publishable** key. The publishable key may be labelled `anon`.
2. Put them in [`src/config.js`](../src/config.js).
   - The publishable key is meant to be public. The privacy rules from step 2 decide what anyone can see.
   - **Never** put the `service_role` or **secret** key in the app.

## 5. First sign-in
1. Open the app and tap **Create account**, then **Create team**. You become the team's manager.
   - The sample notes on that phone become the team's starting data. Use fake data only until CCDAS signs off on privacy.
2. Go to **Me**, then **People**, and add an invite for each person: their name, email and role.
3. Tap **Copy or share invite message** and send it to them. It has the app link and an invite code.
   They open the link, tap **Create account** with that same email, and join straight away.
   - The email and the code must both match, so someone who only knows the email can't join.
   - Opened the app another way, for example from the Home Screen? They type the code on the **Join a team** screen.
   - Lost the message? **Send**, next to their name in **Invited, not joined yet**, sends it again. **Cancel** stops the code working.

## 6. Lock-screen alerts (optional)
Family and managers can get an alert on their phone when a carer reports an incident, even when CareNotes is closed.
The lock screen only says "New incident". Tapping it opens the incident in the app.
1. Step 2 already made the tables (`push_subs`, `push_keys`, `alerts_sent`).
2. Deploy the alert function: `supabase functions deploy alert --no-verify-jwt`
   (or in the dashboard: **Edge Functions**, **Deploy a new function**, name it `alert`, paste the three files from
   [`supabase/functions/alert`](../supabase/functions/alert), and turn **Verify JWT** off. The function checks the sign-in itself.)
3. Nothing else to set up. The function makes its own signing key the first time someone turns alerts on.
4. In the app: **Me**, then **Alerts on this phone**, then **Turn on alerts**. Tap **Test alert** to check it works.
   - iPhone: alerts only work once CareNotes is on the Home Screen (iOS 16.4 or later). Open it from there, then turn them on.

## What's stored where
| What | Where |
|---|---|
| Notes, logs, incidents, care plan, shift reports | Supabase `records` table in Sydney. A copy also stays on the phone so the app works offline |
| Voice notes and ID videos | Supabase Storage, in the private `media` bucket, in one folder per team |
| Old versions of anything edited | `record_history`, which managers can read |
| Invites and their codes | `invites`, which only managers and family can read. A code works once, with its own email |
| Phones that turned on alerts | `push_subs`. Each person sees only their own. No names or care details |

Free plan limits: 500 MB of database, 1 GB of files, and the project pauses after 7 days with no use. Opening it in the dashboard wakes it up. The Pro plan is US$25 a month and removes the pause. [Supabase pricing](https://supabase.com/pricing)
