import {makeApp} from './server.mjs';
import {publicWebsite} from './sharing.mjs';
const port = Number(process.env.PORT || 3000);
let origin;
if (process.env.RENDER === 'true') {
  origin = publicWebsite(process.env.PUBLIC_BASE_URL || process.env.RENDER_EXTERNAL_URL);
  if (!origin) throw new Error('Set PUBLIC_BASE_URL or use the Render-provided public HTTPS URL.');
  if (process.env.BONDOG_RENDER_DEMO !== 'true' || process.env.DB_FILE !== ':memory:') {
    throw new Error('Render Free preview requires BONDOG_RENDER_DEMO=true and DB_FILE=:memory:. Use test data only.');
  }
  console.log('Render Free preview uses in-memory SQLite. Data resets whenever the process stops.');
}
const {app} = await makeApp({origin});
const server = app.listen(port, process.env.HOST || (process.env.RENDER === 'true' ? '0.0.0.0' : '127.0.0.1'), () => {
  console.log('Bon W Bondog is listening on port '+server.address().port);
});
