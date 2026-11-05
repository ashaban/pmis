// Load server/.env no matter how the app is started (`node src/index.js`, npm start, systemd).
// Variables already set in the environment win. Must be the first import in index.js.
try {
  process.loadEnvFile(new URL('../.env', import.meta.url))
} catch (e) {
  if (e.code !== 'ENOENT') throw e
}
