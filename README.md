# Swarm Checkin Exporter

### Description
This is a simple script to export Swarm checkins to a CSV. The CSVs are split into groups of 2000 so that they can then be uploaded to [Google My Maps](https://www.google.com/maps/d/u/0/) (see My Maps upload instructions [here](https://support.google.com/mymaps/answer/3024836)).

### Setup
The Swarm API NPM package didn't work for this tool because it could only fetch checkins since a certain timestamp, not by offset. Given the API's implicit 100-checkin limit, it would have been hard to fetch all records. Also, Swarm doesn't have an API dashboard to create a client ID/Secret.

**Get the correct OAuth token (important):**
1. Log in at https://swarmapp.com and open the **History** page (or open directly: https://swarmapp.com/history).
2. Open your browser’s developer tools → **Network** tab.
3. Refresh the page so requests populate.
4. In the request list, click the API call that includes `oauth_token` in its **query string** (often a request to the Foursquare v2 API triggered by the History page).
5. In the **Headers** pane, under **Query String Parameters**, copy the value of `oauth_token`.
   - **Do not** copy a value from the **Cookies** panel; that token is often stale and will cause `401 unauthorized`.
6. Create your env file:
   - Duplicate `.env.example` to `.env`
   - Paste the token as:
     ```
     OAUTH_TOKEN=<the value you copied>
     ```
7. Keep `.env` out of version control (already ignored by default).

If you get a `401` later, repeat the steps above to grab a fresh token while you’re logged in to Swarm.

### Running the script
1. Install dependencies:

`npm install`

2. Run the exporter (default behavior; no timestamp column):

`npm run main`

3. Optional: include timestamps with the `--date` flag (default remains unchanged when omitted):
- Local venue time (uses Swarm’s `timeZoneOffset` when available; falls back to UTC):
  ```
  npm run main -- --date=local
  ```
- UTC timestamp:
  ```
  npm run main -- --date=utc
  ```
- UNIX epoch seconds:
  ```
  npm run main -- --date=epoch
  ```

Notes:
- When `--date` is provided, the CSV gets a first column named `DATE` (for `local`), `DATE_UTC` (for `utc`), or `TIMESTAMP` (for `epoch`).  
- Without `--date`, the CSV format is unchanged: `NAME, ADDRESS, LAT/LNG`.
- Files are automatically chunked into 2,000-row CSVs to meet Google My Maps’ upload limits.

### Output
The script outputs files called `export_${i}.csv`.
