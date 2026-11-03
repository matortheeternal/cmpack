const L = localize('module-example');

export default class ExampleModule extends CardMagicianModule {
    static createFields() {
        return [];
    }

    async init(card) {
    }

    bind(card, watch) {
    }

    render(card) {
    }

    async styles() {
        return [await this.loadFile('style.css')];
    }
}
