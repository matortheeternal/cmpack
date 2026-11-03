import ExtensionBuilder from './ExtensionBuilder.js';

export default class ExporterExtension extends ExtensionBuilder {
    get name() {
        return 'exporter';
    }
}
