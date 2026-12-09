import {makeApp} from './server.mjs';
const port = Number(process.env.PORT || 3000);
const {app} = await makeApp();
app.listen(port, process.env.HOST || '127.0.0.1', () => console.log('Bon W Bondog is listening on port '+port));
