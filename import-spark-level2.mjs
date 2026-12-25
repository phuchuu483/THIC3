import {readFileSync} from 'node:fs';
import {importSpark} from './import-spark-bank.mjs';

const bank=JSON.parse(readFileSync(new URL('./data/ic3-spark-level-2.json',import.meta.url)));
await importSpark(bank,2,[36,36,36,36,15]);
