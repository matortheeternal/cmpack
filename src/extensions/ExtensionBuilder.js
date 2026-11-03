import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export default class ExtensionBuilder {
    /**
     * @abstract
     */
    get name() {
        throw new Error('Not implemented');
    }

    get templatesPath() {
        return fileURLToPath(new URL('../../templates/', import.meta.url));
    }

    get templateFolderPath() {
        return this._templateFolderPath ||= path.join(this.templatesPath, this.name);
    }

    get filesToCopy() {
        return [
            path.join(this.templatesPath, 'card-magician.d.ts'),
            path.join(this.templatesPath, 'jsconfig.json'),
            ...fs.readdirSync(this.templateFolderPath).map(file => {
                return path.join(this.templateFolderPath, file);
            })
        ];
    }

    build() {
        for (const source of this.filesToCopy) {
            const destination = path.join(process.cwd(), path.basename(source));
            if (fs.existsSync(destination)) continue;
            fs.cpSync(source, destination, { recursive: true });
        }
    }
}
