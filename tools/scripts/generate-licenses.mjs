import fs from 'node:fs';
import path from 'node:path';

const out = ['# Third-Party Licenses & Attributions\n'];
const srcDir = path.resolve('tools/sources');

if (fs.existsSync(srcDir)) {
  for (const f of fs.readdirSync(srcDir).sort()) {
    if (f.endsWith('.LICENSE')) {
      out.push(`## Dictionary: ${f.replace('.LICENSE', '')}\n`);
      out.push('```text\n' + fs.readFileSync(path.join(srcDir, f), 'utf8').trim() + '\n```\n');
    }
  }
}

out.push('## Runtime & Build Dependencies\n');
out.push('- **Svelte 5** (MIT License)\n- **Workbox** (MIT License)\n- **idb** (ISC License)\n- **yaml-rust2** (MIT / Apache-2.0 License)\n');

fs.writeFileSync('LICENSES.md', out.join('\n'));
console.log('[generate-licenses] LICENSES.md generated.');
