// One-off bulk import of all Hamburg house coordinates into area.addresses.
// Optional: without it, addresses are fetched and cached one by one on first lookup.
//   DATABASE_URL=... pnpm import:addresses
import { importAllAddresses } from "../src/ingest"

importAllAddresses()
  .then((n) => {
    console.log(`done: ${n} addresses`)
    process.exit(0)
  })
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
