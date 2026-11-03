const L = localize('example-exporter');

export default class ExampleExporter extends CardMagicianExporter {
    saveOutputs = true;

    static get options() {
        return [];
    }

    getOutputCount() {
    }

    async prepare() {
    }

    async *produce() {
    }

    async *transform(artifact) {
    }
}
