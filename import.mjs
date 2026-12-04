import {neon} from '@neondatabase/serverless';
// Build-time check only: the archive table must already exist and hold the club data. Nothing is written.
const sql=neon(process.env.DATABASE_URL);
const [row]=await sql`SELECT data,revision FROM losturcos_archive WHERE id=1`;
if(!row||!Array.isArray(row.data?.players)||!row.data.weeks)throw Error('Club archive missing');
console.log('Archive verified:', row.data.players.length,'players,',Object.keys(row.data.weeks).length,'weeks, revision',row.revision);
