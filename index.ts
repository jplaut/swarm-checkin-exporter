const createCsvWriter = require('csv-writer').createObjectCsvWriter;
const axios = require('axios');
require('dotenv').config()

type Checkin = {
  createdAt: number;
  timeZoneOffset?: number;
  venue: {
    name: string;
    location: {
      lat: number;
      lng: number;
      formattedAddress: string[];
    }
  }
};

type CheckinResponse = {
  checkins: {
    count: number;
    items: Checkin[];
  }
};

type DateMode = 'none' | 'local' | 'utc' | 'epoch';

function parseDateMode(): DateMode {
  // Accept --date=local|utc|epoch (case-insensitive) default to 'none'
  const arg = process.argv.find(a => a.startsWith('--date'));
  if (!arg) return 'none';
  const val = (arg.split('=')[1] || '').toLowerCase();
  if (val === 'local' || val === 'utc' || val === 'epoch') return val;
  console.warn(`Unrecognized --date value "${val}", defaulting to no date column.`);
  return 'none';
}

function formatLocalDate(createdAt: number, tzOffsetMin?: number): string {
  const ms = createdAt * 1000 + (tzOffsetMin ?? 0) * 60 * 1000;
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  const yyyy = d.getUTCFullYear();
  const mm = pad(d.getUTCMonth() + 1);
  const dd = pad(d.getUTCDate());
  const hh = pad(d.getUTCHours());
  const mi = pad(d.getUTCMinutes());
  const ss = pad(d.getUTCSeconds());
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`;
}

function formatUTCDate(createdAt: number): string {
  const iso = new Date(createdAt * 1000).toISOString();
  return iso.slice(0, 19).replace('T', ' ');
}

const VERSION: string = new Date().toISOString().slice(0,10).replace(/-/g,"");

function buildHeaders(dateMode: DateMode) {
  const base = [
    { id: 'name',    title: 'NAME' },
    { id: 'address', title: 'ADDRESS' },
    { id: 'latlng',  title: 'LAT/LNG' }
  ];
  if (dateMode === 'local') {
    return [{ id: 'date', title: 'DATE' }, ...base];
  }
  if (dateMode === 'utc') {
    return [{ id: 'date', title: 'DATE_UTC' }, ...base];
  }
  if (dateMode === 'epoch') {
    return [{ id: 'timestamp', title: 'TIMESTAMP' }, ...base];
  }
  return base;
}

const createCSVWriter = (i: number, dateMode: DateMode) => (
  createCsvWriter({
    path: `export_${i}.csv`,
    header: buildHeaders(dateMode)
  })
);

function createRows(checkins: Checkin[], dateMode: DateMode): Record<string, string>[] {
  return checkins.map(ci => {
    const base = {
      name: ci.venue.name,
      // strip cross-streets like "(btwn Broadway & 8th Ave)"
      address: ci.venue.location.formattedAddress.join(', ').replace(/ \([^)]*\)/g, ''),
      latlng: `${ci.venue.location.lat},${ci.venue.location.lng}`
    };

    if (dateMode === 'local') {
      return { date: formatLocalDate(ci.createdAt, ci.timeZoneOffset), ...base };
    }
    if (dateMode === 'utc') {
      return { date: formatUTCDate(ci.createdAt), ...base };
    }
    if (dateMode === 'epoch') {
      return { timestamp: String(ci.createdAt), ...base };
    }
    return base;
  });
}

async function main() {
  const DATE_MODE = parseDateMode();
  if (DATE_MODE !== 'none') {
    console.log(`Including date column: ${DATE_MODE}`);
  }

  let totalCount = 1, csvIndex = 1;
  let csvWriter = createCSVWriter(csvIndex, DATE_MODE);

  const params: Record<string, any> = {
    v: VERSION,
    limit: 250, // max per docs
    offset: 0,
    oauth_token: process.env.OAUTH_TOKEN
  };

  while (params.offset < totalCount) {
    const checkinRequest = await axios.get(`https://api.foursquare.com/v2/users/self/checkins`, { params });
    const response: CheckinResponse = checkinRequest.data.response;

    totalCount = response.checkins.count;
    console.log(`Exporting ${params.offset} - ${params.offset + response.checkins.items.length} of ${totalCount}`);
    params.offset += response.checkins.items.length;

    // limit each CSV to 2000 so upload to My Maps works
    if (params.offset > csvIndex * 2000) {
      csvIndex += 1;
      csvWriter = createCSVWriter(csvIndex, DATE_MODE);
    }

    await csvWriter.writeRecords(createRows(response.checkins.items, DATE_MODE));
  }

  console.log(`Completed exporting ${params.offset} checkins.`);
}

main();
