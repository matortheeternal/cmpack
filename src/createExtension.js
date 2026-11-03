import GameExtension from './extensions/GameExtension.js';
import TemplateExtension from './extensions/TemplateExtension.js';
import CardPartExtension from './extensions/CardPartExtension.js';
import ExporterExtension from './extensions/ExporterExtension.js';

const extensionBuilders = {
    game: GameExtension,
    template: TemplateExtension,
    cardpart: CardPartExtension,
    exporter: ExporterExtension
};

export const extensionTypes = Object.keys(extensionBuilders);

export default function createExtension(type) {
    const ExtensionBuilder = extensionBuilders[type];
    const builder = new ExtensionBuilder();
    builder.build();
}
