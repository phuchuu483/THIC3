import {readFileSync} from 'node:fs';
import {importSpark} from './import-spark-bank.mjs';

const bank=JSON.parse(readFileSync(new URL('./data/ic3-spark-level-1.json',import.meta.url)));
await importSpark(bank,1,[30,30,38]);
