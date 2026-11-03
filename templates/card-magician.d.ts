export declare type AppEnvironment = Readonly<{
    id: string;
    version: string;
    runtimeVersion: string;
    isDevelopment: boolean;
    resourceMode: 'bundle' | 'directory';
    args: readonly string[];
    paths: Readonly<{
        userExtensions: string;
        plugins: string;
        content: string;
        data: string;
    }>;
}>;

declare class BaseCardModel {
    constructor(key: any);
    fields: any[];
    options: any[];
    modules: any[];
    id: any;
    dispose(): void;
    saveField(field: any): Promise<any>;
    loadField(cardFaceData: any, field: any): Promise<any>;
    save(): Promise<{}>;
    load(cardFaceData: any): Promise<void>;
    loadModule(modulePath: any): Promise<any>;
    loadModules(components: any): Promise<void>;
    setupRenderPipeline(): void;
    loadFields(key?: string): void;
    hasLoadedModule(module: any): boolean;
    loadStyles(parent: any): Promise<void[]>;
    initializeModules(template: any, parent: any): Promise<void>;
    bindWatchers(): void;
}

/**
 * Base properties shared by all field definitions.
 */
declare type BaseField = {
    /**
     * - Key under which this field’s value
     *   is stored on the card.
     */
    id: string;
    /**
     * - User-facing label.
     */
    label: string;
    /**
     * - Optional grouping (creates nested UI groups).
     */
    group?: string | undefined;
    /**
     * - Default value used when card is created.
     */
    default?: string | undefined;
};

/**
 * Blend modes supported by the blending engine.
 */
declare type BlendMode = ("multiply" | "screen" | "overlay" | "softLight" | "hardLight" | "colorDodge" | "colorBurn" | "linearBurn" | "difference" | "exclusion" | "symmetricOverlay");

/**
 * A blob URL pointing to an in-memory file, produced by URL.createObjectURL().
 * Example: "blob:http://localhost/abc123"
 */
declare type BlobURL = string;

declare type card_2 = CardMagicianCard_2;
export { card_2 as card }

/**
 * Reactive card face data model.
 *
 * NOTE:
 *   CardFace is intentionally extensible. Modules may attach arbitrary
 *   additional reactive properties to it, which become visible to other
 *   modules. Only core properties are documented here.
 */
declare type CardFace = {
    /**
     * - Face key. e.g. 'front'
     */
    id: string;
    dom: DOMBuilder;
    form: DOMBuilder;
    fields: Array<Field_2>;
    /**
     * - Nested subcards.
     */
    subCards: Array<CardFace>;
    /**
     * - Saves the face.
     */
    save: () => Promise<object>;
    /**
     * - Loads face data.
     */
    load: (arg0: object) => Promise<void>;
    /**
     * - Resolve parent.
     */
    parent: () => CardFace | null;
    /**
     * - Active modules.
     */
    modules: () => Array<CardMagicianModule_2>;
};

export declare class CardFaceModel extends BaseCardModel {
    dom: DOMBuilder_2;
    form: DOMBuilder_2;
    optionsForm: DOMBuilder_2;
    subcards: any[];
}

declare class CardMagicianCard_2 {
    static load(filePath: any): Promise<CardMagicianCard_2>;
    constructor(cardData?: {});
    setDataPath(filePath: any): Promise<void>;
    set baseName(value: any);
    get baseName(): any;
    get fileDefinitions(): any[];
    /**
     * @abstract
     * @returns {string}
     */
    get name(): string;
    loadFiles(filesByName: any): Promise<void>;
    renameFiles(): Promise<void>;
    deleteFiles(): Promise<void>;
    removeClearedImages(): Promise<void>;
    saveImages(saveAll?: boolean): Promise<void>;
    saveData(): Promise<void>;
    save(saveAll?: boolean): Promise<void>;
    #private;
}
export { CardMagicianCard_2 as CardMagicianCard }

declare type CardMagicianCardConstructor_2 = typeof CardMagicianCard_2;
export { CardMagicianCardConstructor_2 as CardMagicianCardConstructor }

declare class CardMagicianExporter_2 {
    /**
     * Returns the option field definitions for this exporter.
     *
     * @abstract
     * @returns {Array<Field>}
     */
    static get options(): Array<Field>;
    /**
     * @param {ExporterConfig} config - Exporter option values.
     * @param {ExporterMetadata} metadata - Exporter identity and location.
     */
    constructor(config: ExporterConfig, metadata: ExporterMetadata);
    /** @type {ExporterConfig} */
    config: ExporterConfig;
    metadata: ExporterMetadata_2;
    get id(): string;
    get folder(): string;
    get version(): string;
    get dependencies(): string[];
    get exporterPath(): string;
    get defaultConfig(): {};
    /**
     * Returns a path for a file in this module's folder.
     *
     * @param {string} localPath - Path relative to the module's directory.
     * @returns {string} - Fully qualified path for the file.
     */
    resolvePath(localPath: string): string;
    /**
     * Returns a path for a file in this module's assets folder.
     *
     * @param {string} assetPath - Path relative to the module's `assets` directory.
     * @returns {string} - Fully qualified path for the asset.
     */
    resolveAsset(assetPath: string): string;
    /**
     * Loads a text file from inside the module folder.
     *
     * @async
     * @param {string} localPath - Path relative to the module root.
     * @returns {Promise<string>} Resolves with the file's text content.
     */
    loadFile(localPath: string): Promise<string>;
    /**
     * Invoked once before transforms and manifest access.
     *
     * @returns {Promise<void>}
     */
    prepare(): Promise<void>;
    /**
     * Invoked with each artifact output from exporters this exporter depends on.
     *
     * @template {ExportArtifact} T
     * @param {T} artifact
     * @yields {Promise<OutputItem>}
     */
    transform<T extends ExportArtifact>(artifact: T): AsyncGenerator<never, void, unknown>;
    /**
     * Asynchronously generates outputs to write to disk or pass to later exporters.
     *
     * @yields {Promise<OutputItem>}
     */
    produce(): AsyncGenerator<never, void, unknown>;
    /**
     * @abstract
     * Returns the number of distinct artifacts this exporter will output given
     * a number of artifacts that will be passed to its transform function.
     * @param {number} inputCount
     * @returns {number}
     */
    getOutputCount(inputCount: number): number;
}
export { CardMagicianExporter_2 as CardMagicianExporter }

declare class CardMagicianGame_2 {
    /**
     * @param {GameMetadata} metadata - Metadata loaded and parsed from game.json.
     */
    constructor(metadata: GameMetadata);
    gamePath: string;
    id: string;
    version: string;
    /** @type {string} */
    name: string;
    /** @type {CardMagicianCardConstructor} */
    Card: CardMagicianCardConstructor;
    /** @type {CardMagicianProjectConstructor} */
    Project: CardMagicianProjectConstructor;
    get platform(): {
        watchFile: typeof watchFile;
        debugLog(level: any, message: any, args: any): Promise<any>;
        readBinaryFile(path: any): Promise<any>;
        getParentPath(path: any): Promise<any>;
        onWindowClose(callback: any): Promise<void>;
        openUrl: (url: any) => Promise<any>;
        sysopen: (path: any) => Promise<any>;
        openSvgEditor: (executable: any, filename: any) => Promise<any>;
        openSingleFileDialog: (label: any, filters: any) => Promise<any>;
        openFolderDialog: (label: any) => Promise<any>;
        saveSingleFileDialog: (label: any, defaultPath: any, filters: any) => Promise<any>;
        getStoredData: (key: any) => Promise<any>;
        storeData: (key: any, value: any) => Promise<any>;
        clearStoredData: () => Promise<any>;
        filesystem: {
            readDirectory: (...args: any[]) => Promise<any>;
            readFile: (...args: any[]) => Promise<any>;
            writeFile: (...args: any[]) => Promise<any>;
            writeBinaryFile: (...args: any[]) => Promise<any>;
            readBinaryFile: (...args: any[]) => Promise<any>;
            getAbsolutePath: (...args: any[]) => Promise<any>;
            getStats: (...args: any[]) => Promise<any>;
            checkFileExists: (...args: any[]) => Promise<any>;
            checkFolderExists: (...args: any[]) => Promise<any>;
            getJoinedPath: (...args: any[]) => Promise<any>;
            getPathParts: (...args: any[]) => Promise<any>;
            moveFile: (...args: any[]) => Promise<any>;
            copyFile: (...args: any[]) => Promise<any>;
            createDirectory: (...args: any[]) => Promise<any>;
            rmrf: (...args: any[]) => Promise<any>;
        };
        readDirectory: (...args: any[]) => Promise<any>;
        readFile: (...args: any[]) => Promise<any>;
        writeFile: (...args: any[]) => Promise<any>;
        writeBinaryFile: (...args: any[]) => Promise<any>;
        getAbsolutePath: (...args: any[]) => Promise<any>;
        getStats: (...args: any[]) => Promise<any>;
        checkFileExists: (...args: any[]) => Promise<any>;
        checkFolderExists: (...args: any[]) => Promise<any>;
        getJoinedPath: (...args: any[]) => Promise<any>;
        getPathParts: (...args: any[]) => Promise<any>;
        moveFile: (...args: any[]) => Promise<any>;
        copyFile: (...args: any[]) => Promise<any>;
        createDirectory: (...args: any[]) => Promise<any>;
        rmrf: (...args: any[]) => Promise<any>;
        getMounts: () => Promise<any>;
        mount: (path: any, target: any) => Promise<any>;
        unmount: (path: any) => Promise<any>;
        writeProcessOutput: (data: any) => Promise<any>;
        writeProcessError: (data: any) => Promise<any>;
        terminateApp: (code?: number) => Promise<any>;
        reloadApp: () => void;
        startFileWatch: (id: any, filename: any) => Promise<any>;
        stopFileWatch: (id: any) => Promise<any>;
        onFileChange: (callback: any) => any;
    };
    /**
     * Returns a path for a file in this game's folder.
     *
     * @param {string} localPath - Path relative to the game's directory.
     * @returns {string} - Fully qualified path for the file.
     */
    resolvePath(localPath: string): string;
    /**
     * Returns a path for a file in this game's assets folder.
     *
     * @param {string} assetPath - Path relative to the game's `assets` directory.
     * @returns {string} - Fully qualified path for the asset.
     */
    resolveAsset(assetPath: string): string;
    /**
     * Loads a text file from inside the game folder.
     *
     * @async
     * @param {string} localPath - Path relative to the module root.
     * @returns {Promise<string>} Resolves with the file's text content.
     */
    loadFile(localPath: string): Promise<string>;
    /**
     * Loads a font file from this game's folder and registers it.
     *
     * @async
     * @param {string} fontName - Name to register the loaded font under.
     * @param {string} localPath - Path inside the module's /assets folder.
     * @returns {Promise<void>}
     */
    loadFont(fontName: string, localPath: string): Promise<void>;
    /**
     * Returns the id of the default template to use with this game.
     *
     * @abstract
     * @returns {string|undefined}
     */
    get defaultTemplateId(): string | undefined;
    /**
     * Returns all column definitions this game.
     *
     * @abstract
     * @returns {Array<Column>}
     */
    get columns(): Array<Column>;
    /**
     * Registers a SerializerAdapter constructed by a passed factory
     * function with the adapter registry, allowing it to be used when
     * loading and saving set files.
     *
     * @param {function(SerializerAdapter)} factory
     * @param {boolean} [asBinaryAdapter=false]
     * @returns {object}
     */
    addSerializerAdapter(factory: (arg0: SerializerAdapter_2) => any, asBinaryAdapter?: boolean): object;
    /**
     * Creates a manager for a collection persisted as YAML on disk.
     * Await load() before accessing items. Manager mutations schedule debounced
     * saves; direct item edits require scheduleSave(). Await flush() to finish
     * pending writes.
     *
     * @param {CollectionOptions} options - Persistence and item callbacks.
     * @returns {CollectionManager}
     *   A new manager whose collection has not yet been loaded.
     */
    manageCollection(options: CollectionOptions): CollectionManager;
    /**
     * This function gets called when a user attempts to filter a set of cards.
     * Return an array of cards that match the query. For filter engine, consider
     * using sigil-sifter.
     *
     * @param {Array<card>} cards
     * @param {string} query
     * @returns {Array<card>}
     */
    filter(cards: Array<card>, query: string): Array<card>;
    /**
     * Initializes a set of fields on a passed object and returns a reference to the
     * object. When no object is passed, it creates a new object.
     *
     * @param fields
     * @param {object=} obj
     * @returns {object}
     */
    initializeFields(fields: any, obj?: object | undefined): object;
    /**
     * Registers a modal with the modal manager. Every game should register a
     * set info modal.
     *
     * @param {Modal} ModalClass
     */
    registerModal(ModalClass: Modal): void;
    /**
     * Registers a settings tab in the settings modal. Every game should register a
     * project details settings tab.
     *
     * @param {CardMagicianSettings} SettingsClass
     */
    registerSettings(SettingsClass: CardMagicianSettings): void;
    registerLanguage(languageName: any, language: any, css: any): (updatedLanguage: any) => void;
}
export { CardMagicianGame_2 as CardMagicianGame }

/**
 * Base class for Card Magician modules which provides utility
 * functions for loading assets, files, fonts and performing
 * graphical operations.
 */
declare class CardMagicianModule_2 {
    /**
     * Creates card field definitions for this module without requiring an
     * instance or card model.
     *
     * @returns {Array<Field>}
     */
    static createFields(): Array<Field_2>;
    /**
     * Creates option field definitions for this module without requiring an
     * instance or card model.
     *
     * @returns {Array<Field>}
     */
    static createOptions(): Array<Field_2>;
    /**
     * @param {CardFace} card - The card face this module is associated with.
     * @param {string} modulePath - Module identifier relative to cardparts/.
     * @param {MountedDirectory} [directory] - Directory containing the module.
     */
    constructor(card: CardFace, modulePath: string, directory?: MountedDirectory);
    card: CardFace;
    modulePath: string;
    directory: MountedDirectory_2;
    name: string | undefined;
    /**
     * Invoked when the card this module is associated with is unloaded. Removes
     * watchers by default. Override it to handle other resources if necessary.
     */
    dispose(): void;
    /**
     * Invokes callback whenever the specified object properties are reported to
     * have changed via changed().
     *
     * @param {object} obj - The object to watch for changes.
     * @param {string|string[]|null} keysArg - The key or keys to watch. Passing null
     * or empty string indicates to watch all properties.
     * @param {function} callback - The callback function to execute when a change
     * is reported.
     * @returns {{remove(): void}}
     */
    watch(obj: object, keysArg: string | string[] | null, callback: Function): {
        remove(): void;
    };
    /**
     * Returns a path for a file in this module's folder.
     *
     * @param {string} localPath - Path relative to the module's directory.
     * @returns {string} - Fully qualified path for the file.
     */
    resolvePath(localPath: string): string;
    /**
     * Returns a path for a file in this module's assets folder.
     *
     * @param {string} assetPath - Path relative to the module's `assets` directory.
     * @returns {string} - Fully qualified path for the asset.
     */
    resolveAsset(assetPath: string): string;
    /**
     * Loads a text file from inside the module folder.
     * The file is cached on first read.
     *
     * @async
     * @param {string} localPath - Path relative to the module root.
     * @returns {Promise<string>} Resolves with the file's text content.
     */
    loadFile(localPath: string): Promise<string>;
    /**
     * Tints an image using a color mask.
     *
     * @async
     * @param {ImageOp|string} source - The source image.
     * @param {HexColor} color - Hex color string (e.g. "#ff00aa").
     * @returns {ImageOp} A deferred image operation.
     */
    maskColor(source: ImageOp | string, color: HexColor): ImageOp;
    /**
     * Applies an alpha mask image to another image.
     *
     * @param {ImageOp|string} source - The source image.
     * @param {ImageOp|string} mask - The mask image.
     * @returns {ImageOp} A deferred image operation.
     */
    maskImage(source: ImageOp | string, mask: ImageOp | string): ImageOp;
    /**
     * Blends two images using a pixel-level blending mode.
     *
     * @param {ImageOp|string} imgA - The first image.
     * @param {ImageOp|string} imgB - The second image.
     * @param {BlendMode} [mode='symmetricOverlay'] - Name of the blend mode to use.
     * @returns {ImageOp} A deferred image operation.
     */
    combineBlend(imgA: ImageOp | string, imgB: ImageOp | string, mode?: BlendMode): ImageOp;
    /**
     * Blends two images using a linear gradient between two points.
     *
     * @param {ImageOp|string} imgA - First image.
     * @param {ImageOp|string} imgB - Second image.
     * @param {number} x1 - Gradient start X (0–1 relative).
     * @param {number} y1 - Gradient start Y (0–1).
     * @param {number} x2 - Gradient end X (0–1).
     * @param {number} y2 - Gradient end Y (0–1).
     * @returns {ImageOp} A deferred image operation.
     */
    linearBlend(imgA: ImageOp | string, imgB: ImageOp | string, x1: number, y1: number, x2: number, y2: number): ImageOp;
    /**
     * Blends two images together using a mask image that controls pixel mixing.
     *
     * @async
     * @param {ImageOp|string} imgToMask - The image whose pixels are blended.
     * @param {ImageOp|string} baseImg - The base/background image.
     * @param {ImageOp|string} mask - The mask image (uses red channel as mask).
     * @returns {ImageOp} A deferred image operation.
     */
    maskedBlend(imgToMask: ImageOp | string, baseImg: ImageOp | string, mask: ImageOp | string): ImageOp;
    /**
     * Sets the alpha value of every pixel in the input image to the specified opacity.
     *
     * @async
     * @param {ImageOp|string} image - The image to make transparent.
     * @param {number} opacityValue - The alpha value to use, in the range 0.0 to 1.0.
     * @returns {ImageOp} A deferred image operation.
     */
    makeTransparent(image: ImageOp | string, opacityValue: number): ImageOp;
    /**
     * Loads a font file from this module and registers it in the document
     * via @font-face.
     *
     * @async
     * @param {string} fontName - Name to register the loaded font under.
     * @param {string} localPath - Path inside the module's /assets folder.
     * @returns {Promise<void>}
     */
    loadFont(fontName: string, localPath: string): Promise<void>;
    /**
     * Sanitizes an input string using DOMPurify.
     *
     * @param {string} str - the string to sanitize
     * @param {object} options - sanitize HTML options
     * @returns {string}
     */
    sanitize(str: string, options: object): string;
    /**
     * Escapes HTML markup in a string.
     * @param {string} str
     * @returns {string}
     */
    escapeHTML(str: string): string;
    esc(str: any): string;
    getCardClientRect(element: any): DOMRect;
    objectToStyle(obj: any): string;
    /**
     * Request that this module perform a render update.
     *
     * NOTE:
     *   This function is injected at runtime by `setupRenderPipeline()`.
     *
     * @type {(options?: RequestRenderOptions) => void}
     */
    requestRender: (options?: RequestRenderOptions) => void;
    /**
     * Called once when the module is initialized.
     * Override to load options, assets, or perform setup.
     *
     * @abstract
     * @param {CardFace} card
     * @returns {Promise<void>|void}
     */
    init(card: CardFace): Promise<void> | void;
    /**
     * Returns this module instance's card field definitions.
     *
     * @returns {Array<Field>}
     */
    get fields(): Array<Field_2>;
    /**
     * Returns this module instance's option field definitions.
     *
     * @returns {Array<Field>}
     */
    get options(): Array<Field_2>;
    /**
     * Returns CSS styles to be injected for this module.
     *
     * @abstract
     * @returns {Promise<Array<string>>|Array<string>}
     */
    styles(): Promise<Array<string>> | Array<string>;
    /**
     * Sets up reactive effects connecting card state to module behavior.
     *
     * @abstract
     * @param {CardFace} card
     * @param {(deps:()=>any, fn:()=>Promise<void>|void)=>void} watch
     * @returns {void}
     */
    bind(card: CardFace, watch: (deps: () => any, fn: () => Promise<void> | void) => void): void;
    /**
     * Default render function invoked when you requestRender in this function.
     * Output is written into the associated <module-container> specified in the
     * active template.
     *
     * @abstract
     * @param {CardFace} card
     * @returns {string|undefined}
     */
    render(card: CardFace): string | undefined;
    /**
     * Additional named render methods may be provided, and invoked from
     * <module-container> elements in templates using the render attribute.
     *
     * This method exists only for documentation and does nothing.
     *
     * @abstract
     * @param {CardFace} card
     * @returns {string|undefined}
     */
    renderNamed(card: CardFace): string | undefined;
    #private;
}
export { CardMagicianModule_2 as CardMagicianModule }

declare class CardMagicianProject_2 {
    /**
     * Loads a project from the file found at the provided file path.
     *
     * @param {string} filePath
     * @returns {CardMagicianProject}
     */
    static load(filePath: string): CardMagicianProject_2;
    constructor(data?: {});
    /**
     * @returns {object}
     */
    get defaultExportConfig(): object;
    /**
     * @returns {string}
     */
    get tagsPath(): string;
    /**
     * @returns {string}
     */
    get symbolPath(): string;
    /**
     * @returns {string}
     */
    get cardsFolderPath(): string;
    /**
     * @returns {string}
     */
    get folderPath(): string;
    /**
     * @returns {string}
     */
    get filePath(): string;
    /**
     * Sets the project's file path and all paths that derive from it. Updates
     * resource mounts so `/project` resolves to the project folder.
     *
     * @param {string} value
     * @returns {Promise<void>}
     */
    setFilePath(value: string): Promise<void>;
    /**
     * @abstact
     * @param {string} filePath
     * @returns {Promise<CardMagicianCard>}
     */
    loadCard(filePath: string): Promise<CardMagicianCard>;
    loadCards(): Promise<void>;
    getFilesByName(): Promise<Map<any, any>>;
    loadCardFiles(): Promise<void>;
    loadSymbol(): Promise<void>;
    updateSymbol(source: any): void;
    symbol: any;
    watchFiles({ initial }?: {
        initial?: boolean | undefined;
    }): Promise<void>;
    saveCards(withImages?: boolean): Promise<void>;
    saveSymbol(): Promise<void>;
    editSetSymbol(): Promise<void>;
    save(): Promise<void>;
    saveAll(filePath: any): Promise<void>;
    afterLoad(): Promise<void>;
    #private;
}
export { CardMagicianProject_2 as CardMagicianProject }

declare type CardMagicianProjectConstructor_2 = typeof CardMagicianProject_2;
export { CardMagicianProjectConstructor_2 as CardMagicianProjectConstructor }

declare class CardMagicianSettings_2 extends ReactiveComponent_2 {
    /**
     * A unique identifier for this settings tab.
     *
     * @abstract
     * @type {string}
     */
    static id: string;
    /**
     * A localized string for the label for this settings group.
     *
     * @abstract
     * @type {string}
     */
    static label: string;
    /**
     * Parent to nest the settings tab under in navigation.
     * When null, settings will be top-level.
     *
     * @type {string|null}
     */
    static parentId: string | null;
    /**
     * Used when sorting, larger values sort first.
     *
     * @type {number}
     */
    static groupWeight: number;
    /**
     * Returns true if a field or its options match a given query.
     *
     * @param {object} field
     * @param {string} query
     * @returns {boolean}
     */
    static fieldMatches(field: object, query: string): boolean;
    /**
     * Returns an array of fields that match a search query.
     *
     * @abstract
     * @param {string} query
     * @returns {Array<object>}
     */
    static search(query: string): Array<object>;
    connectedCallback(): void;
    /**
     * Binds event handlers and reactive watchers.
     */
    bind(): void;
    /**
     * Renders the settings.
     *
     * @abstract
     */
    render(): void;
}
export { CardMagicianSettings_2 as CardMagicianSettings }

export declare type Changed = (object: object, paths?: string | string[] | null) => void;

/**
 * Manages an in-memory array backed by a YAML file with debounced writes.
 * ImageFieldValue images are embedded in the YAML as data URLs.
 * Call load() before using the collection. Direct array or item edits require
 * scheduleSave(). Call flush() to finish pending writes.
 */
declare class CollectionManager_2 {
    /**
     * @param {CollectionOptions} options - Persistence and item callbacks.
     */
    constructor(options: CollectionOptions_2);
    options: CollectionOptions_2;
    /**
     * Writes the collection to its current path. The constructor debounces
     * this method so calls schedule a write and repeated calls reset the delay.
     *
     * @returns {Promise<void>} Resolves when the write completes.
     */
    save(): Promise<void>;
    /**
     * Replaces the in-memory collection without scheduling a save.
     *
     * @param {any[]} value - Items to manage.
     */
    set collection(value: any[]);
    /**
     * The mutable array of loaded items.
     *
     * @type {any[]}
     * @throws {Error} If the collection has not been loaded or assigned.
     */
    get collection(): any[];
    /**
     * Resolves the current file path from the configured path segments.
     *
     * @type {Promise<string>}
     */
    get path(): Promise<string>;
    /**
     * Replaces the collection with the YAML file contents, or an empty array
     * when the file does not exist. Discards unsaved in-memory changes.
     *
     * @returns {Promise<void>}
     */
    load(): Promise<void>;
    /**
     * Schedules a debounced save and reports write failures.
     *
     * @returns {void}
     */
    scheduleSave(): void;
    /**
     * Finds the first item accepted by the matches callback.
     *
     * @param {any} value - Lookup value passed to matches.
     * @returns {any|undefined} The matching item, if found.
     */
    find(value: any): any | undefined;
    /**
     * Generates candidates with next(1), next(2), and so on until find() returns
     * a falsy result. Requires a loaded collection and the next callback.
     * Does not create an item or reserve the returned value.
     *
     * @returns {any} The first candidate without a truthy matching item.
     */
    getNextValue(): any;
    /**
     * Builds and appends an item using the create callback, then schedules a save.
     *
     * @param {any} [value] - Input passed to the create callback. Null or undefined
     *   uses getNextValue() to generate an unused value.
     * @returns {any} The newly appended item.
     */
    create(value?: any): any;
    /**
     * Returns the first matching item, or creates one if the match is falsy.
     *
     * @param {any} value - Lookup and creation input.
     * @returns {any} The existing or newly created item.
     */
    findOrCreate(value: any): any;
    /**
     * Removes the item if present and schedules a save if an item was removed.
     *
     * @param {any} item - Item to remove from the collection.
     * @returns {void}
     */
    remove(item: any): void;
    /**
     * Removes every matching item and schedules a save.
     *
     * @param {any} value - Lookup value passed to matches.
     * @returns {void}
     */
    removeAll(value: any): void;
    /** Whether a write is scheduled, running, or awaiting retry after failure. */
    get pending(): any;
    /**
     * Immediately starts any scheduled save and waits for pending writes.
     * Retries a failed save; otherwise does not schedule an additional write.
     *
     * @returns {Promise<void>}
     */
    flush(): Promise<void>;
    #private;
}
export { CollectionManager_2 as CollectionManager }

declare type CollectionOptions_2 = {
    /**
     * - Returns YAML file path segments;
     * evaluated for each load or save.
     */
    path: () => string[];
    /**
     * - Tests a stored item against
     * a lookup value, in that argument order.
     */
    matches: (arg0: any, arg1: any) => boolean;
    /**
     * - Builds an item from a lookup value.
     */
    create: (arg0: any) => any;
    /**
     * - Generates a candidate lookup value
     * from a one-based attempt count. Required by getNextValue() and when create()
     * receives null or undefined. Must eventually produce a value with no match.
     */
    next?: ((arg0: number) => any) | undefined;
    /**
     * - Debounce delay in milliseconds.
     * Falsy values use the default delay.
     */
    saveDelay?: number | undefined;
};
export { CollectionOptions_2 as CollectionOptions }

declare type Column_2 = Record<string, unknown>;
export { Column_2 as Column }

export declare type CreateReporter = (context: Record<string, unknown>) => Reporter;

export declare type DialogOptions = {
    title?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    defaultValue?: string;
};

export declare type DialogService = {
    readonly isOpen: boolean;
    alert(message: string, options?: DialogOptions): Promise<void>;
    confirm(message: string, options?: DialogOptions): Promise<boolean>;
    prompt(message: string, options?: DialogOptions): Promise<string | null>;
};

declare class DOMBuilder_2 {
    root: HTMLDivElement;
    style: HTMLStyleElement;
    styles: any[];
    setHTML(html: any): void;
    addCSS(css: any): void;
}
export { DOMBuilder_2 as DOMBuilder }

export declare type EditorCard = {
    front?: CardFaceModel;
    back?: CardFaceModel;
    [key: string]: unknown;
};

declare class ExportArtifact_2 {
    /**
     * @abstract
     * Returns a Uint8Array or string to use when writing this artifact to disk.
     *
     * @returns {Promise<Uint8Array|string>}
     */
    toBuffer(): Promise<Uint8Array | string>;
    hash(bytes: any): Promise<string>;
    /**
     * @param folder
     * @param localPath
     * @returns {string}
     */
    getExportFilePath(folder: any, localPath: any): string;
}
export { ExportArtifact_2 as ExportArtifact }

declare type ExporterConfig_2 = Record<string, unknown>;
export { ExporterConfig_2 as ExporterConfig }

declare type ExporterMetadata_2 = {
    id: string;
    path: string;
    version: string;
    folder?: string;
    dependencies?: string[];
};
export { ExporterMetadata_2 as ExporterMetadata }

declare type Field_2 = InputField | TextareaField | SelectField | ImageField;
export { Field_2 as Field }

/**
 * A single option in a select-type field.
 */
declare type FieldOption = {
    /**
     * - Option identifier.
     */
    id: string;
    /**
     * - Human-friendly label.
     */
    name: string;
    /**
     * - Optional icon to render next to the option.
     */
    imageUrl?: string | undefined;
    /**
     * Nested submenu items (for group selects).
     */
    items?: FieldOption[] | undefined;
    /**
     * If true, renders a <sl-divider> instead of an option.
     */
    separator?: boolean | undefined;
};

declare type FileWatchCallback = (event: FileWatchEvent) => void | Promise<void>;

declare type FileWatchError = {
    message: string;
    code?: string | undefined;
};

declare type FileWatchEvent = {
    type: "change" | "delete" | "error";
    /**
     * Absolute path of the watched file.
     */
    path: string;
    /**
     * Present for error events.
     */
    error?: FileWatchError | undefined;
};

declare type GameMetadata_2 = { path: string; id: string; version: string };
export { GameMetadata_2 as GameMetadata }

/**
 * A color expressed as a hex string.
 * Accepts #RGB, #RRGGBB, or #RRGGBBAA formats.
 */
declare type HexColor = string;

/**
 * Image selection field (with crop parameters, etc.)
 */
declare type ImageField = Omit<BaseField, "default"> & {
    type: "image";
    default?: ImageFieldValue;
};

/**
 * Value stored in the card model for image-type fields.
 */
declare type ImageFieldValue = {
    image: BlobURL | null;
    xOffset?: number | undefined;
    yOffset?: number | undefined;
    width?: number | undefined;
    height?: number | undefined;
};

declare class ImageOp_2 {
    static register(fn: any, numImageArgs?: number): () => ImageOp_2;
    constructor(name: any, args: any);
    name: any;
    args: any;
    makeFilename(imageFormat: any): string;
    execute(): any;
    publish(imageFormat?: string, imageQuality?: number): Promise<any>;
}
export { ImageOp_2 as ImageOp }

/**
 * Single-line text input field.
 */
declare type InputField = BaseField & {
    type: "input";
    inputType?: string;
};

export declare type Localize = (namespace: string) => (
strings: TemplateStringsArray, ...values: unknown[]
) => string;

export declare type Log = (group: string) => Logger;

export declare type Logger = {
    debug(message: unknown, ...args: unknown[]): void;
    info(message: unknown, ...args: unknown[]): void;
    warn(message: unknown, ...args: unknown[]): void;
    error(message: unknown, ...args: unknown[]): void;
};

declare class Modal_2 extends ReactiveComponent_2 {
    static id: string;
    saveProject(): any;
    connectedCallback(): void;
    unregisterExitSave: (() => void) | undefined;
    bind(): void;
    get onClickHandlers(): {
        close: () => void;
    };
    get model(): {};
    set data(newData: {});
    get data(): {};
    get fields(): never[];
    close(): void;
    renderBody(): string;
    renderActions(): null;
    render(): void;
    #private;
}
export { Modal_2 as Modal }

declare class MountedDirectory_2 {
    constructor(filePath: any, urlPath: any);
    filePath: any;
    urlPath: any;
    resolvePath(relativePath?: string): any;
    url(relativePath?: string): any;
    child(relativePath: any): MountedDirectory_2;
    mount(): Promise<any>;
    exists(filename: any): Promise<any>;
    existsDirectory(): Promise<any>;
    readText(filename: any): Promise<any>;
    readJson(filename: any): Promise<any>;
    writeText(filename: any, text: any): Promise<any>;
    readDirectory(options: any): Promise<any>;
}
export { MountedDirectory_2 as MountedDirectory }

declare type OutputItem_2 = {
    /**
     *  Relative file path to write the artifact to.
     */
    filePath: string;
    /**
     *  Artifact object to write to disk.
     */
    artifact: ExportArtifact;
};
export { OutputItem_2 as OutputItem }

declare class ReactiveComponent_2 extends HTMLElement {
    watch(watchId: any, obj: any, keysArg: any, callback: any): {
        remove: () => void;
    };
    disconnectedCallback(): void;
    on(eventName: any, callback: any): void;
    emit(name: any, detail: any): void;
    handleEvents(eventName: any, handlers: any): void;
    #private;
}
export { ReactiveComponent_2 as ReactiveComponent }

export declare type Reporter = (id: string, error: unknown, data?: unknown) => void;

/**
 * Options passed to requestRender().
 */
declare type RequestRenderOptions = {
    /**
     * Optional name of the specific render method to invoke.
     * If omitted, the system will update all `<module-container>` instances
     * associated with this module.
     */
    render?: string | undefined;
};

/**
 * Dropdown select field with nested options.
 */
declare type SelectField = BaseField & {
    type: "select";
    options: Array<FieldOption>;
    default: string;
};

/**
 * Abstract base class for serializers that use type adapters to transform
 * an arbitrary object graph into an intermediate representation, and then
 * into a final encoded format (JSON, binary, etc.).
 */
declare class Serializer_2 {
    static matches(filePath: any): boolean;
    static save(filePath: any, data: any, options?: {}): Promise<void>;
    static load(filePath: any): Promise<any>;
    /**
     * @param {Array<SerializerAdapter>} [adapters=null]
     *   List of serialization adapters.
     */
    constructor(adapters?: Array<SerializerAdapter>);
    /** @type {Array<SerializerAdapter>} */
    adapters: Array<SerializerAdapter>;
    /**
     * Encode the intermediate representation into the final serialized form.
     * Subclasses must implement this.
     *
     * @abstract
     * @param {any} value - The intermediate representation.
     * @returns {Promise<any>}
     */
    encode(value: any): Promise<any>;
    /**
     * Decode a serialized payload into the intermediate representation.
     * Subclasses must implement this.
     *
     * @abstract
     * @param {any} value - The encoded payload.
     * @returns {Promise<any>}
     */
    decode(value: any): Promise<any>;
    /**
     * Serialize an object by converting it through intermediate representation
     * and then through the specific format encoder.
     *
     * @param {any} value - The object to serialize.
     * @param {object} options - Options available to adapters during encoding.
     * @param {boolean} [options.embedImages=false] - Embed image bytes as data URLs.
     * @returns {Promise<any>} The serialized payload.
     */
    serialize(value: any, options?: {
        embedImages?: boolean | undefined;
    }): Promise<any>;
    options: {
        embedImages?: boolean | undefined;
    } | undefined;
    /**
     * Deserialize a payload by decoding the format and then reconstructing
     * the object graph using adapters.
     *
     * @param {any} value - Serialized payload.
     * @returns {Promise<any>} The fully reconstructed value.
     */
    deserialize(value: any): Promise<any>;
    /**
     * Encode a plain object (non-array, non-special-type).
     *
     * @param {object} value
     * @returns {Promise<object>}
     */
    encodeObject(value: object): Promise<object>;
    /**
     * Encode an arbitrary value by detecting adapters or falling back to
     * object/array recursion.
     *
     * @param {any} value
     * @returns {Promise<any>}
     */
    encodeNode(value: any): Promise<any>;
    /**
     * Decode a plain object (non-array, non-adapted node).
     *
     * @param {object} node
     * @returns {Promise<object>}
     */
    decodeObject(node: object): Promise<object>;
    /**
     * Decode an arbitrary node by using adapters or recursively descending
     * into arrays and objects.
     *
     * @param {any} node
     * @returns {Promise<any>}
     */
    decodeNode(node: any): Promise<any>;
}
export { Serializer_2 as Serializer }

/**
 * Abstract base class for all type adapters used by Serializer.
 * Adapters convert between runtime values and intermediate representation nodes.
 */
declare class SerializerAdapter_2 {
    /**
     * Unique type identifier stored in the intermediate representation.
     * Subclasses must override this value.
     * @type {string}
     */
    nodeType: string;
    /**
     * Determine whether this adapter can encode the given value.
     *
     * @abstract
     * @param {any} value - The runtime value to inspect.
     * @returns {boolean} True if this adapter should encode the value.
     */
    canEncode(value: any): boolean;
    /**
     * Determine whether this adapter can decode the given node.
     *
     * @abstract
     * @param {any} node - The intermediate node to inspect.
     * @returns {boolean} True if this adapter should encode the value.
     */
    canDecode(node: any): boolean;
    /**
     * Encode a runtime value into an intermediate representation node.
     *
     * @abstract
     * @param {any} value - The value to encode.
     * @param {Serializer} serializer - The serializer instance.
     * @returns {Promise<object>} The encoded intermediate node.
     */
    encode(value: any, serializer: Serializer): Promise<object>;
    /**
     * Decode an intermediate representation node back into a runtime value.
     *
     * @abstract
     * @param {object} node - The encoded node.
     * @param {Serializer} serializer - The serializer instance.
     * @returns {Promise<any>} The decoded runtime value.
     */
    decode(node: object, serializer: Serializer): Promise<any>;
}
export { SerializerAdapter_2 as SerializerAdapter }

/**
 * Multiline text area field.
 */
declare type TextareaField = BaseField & {
    type: "textarea";
};

/**
 * Watch changes, deletion, and recreation after file stats settle for 250ms.
 * The parent directory must exist. Does not emit an initial event.
 * Watches are released by clear(), window reload, or the returned unsubscribe.
 *
 * @param {string} filename
 * @param {FileWatchCallback} callback
 * @returns {Promise<function(): Promise<void>>} Resolves when watching is ready.
 */
declare function watchFile(filename: string, callback: FileWatchCallback): Promise<() => Promise<void>>;

export { }

declare global {
    type Field = import('./card-magician.js').Field;
    type ExportArtifact = import('./card-magician.js').ExportArtifact;
    type OutputItem = import('./card-magician.js').OutputItem;
    type CollectionOptions = import('./card-magician.js').CollectionOptions;
    type CollectionManager = import('./card-magician.js').CollectionManager;
    type GameMetadata = import('./card-magician.js').GameMetadata;
    type CardMagicianCardConstructor = import('./card-magician.js').CardMagicianCardConstructor;
    type CardMagicianProjectConstructor = import('./card-magician.js').CardMagicianProjectConstructor;
    type ExporterConfig = import('./card-magician.js').ExporterConfig;
    type ExporterMetadata = import('./card-magician.js').ExporterMetadata;
    type CardMagicianCard = import('./card-magician.js').CardMagicianCard;
    type card = import('./card-magician.js').card;
    type Modal = import('./card-magician.js').Modal;
    type CardMagicianSettings = import('./card-magician.js').CardMagicianSettings;
    type Serializer = import('./card-magician.js').Serializer;
    type SerializerAdapter = import('./card-magician.js').SerializerAdapter;
    type MountedDirectory = import('./card-magician.js').MountedDirectory;
    type ImageOp = import('./card-magician.js').ImageOp;
    type DOMBuilder = import('./card-magician.js').DOMBuilder;
    type Column = import('./card-magician.js').Column;
    type ReactiveComponent = import('./card-magician.js').ReactiveComponent;
    var appEnvironment: import('./card-magician.js').AppEnvironment;
    const activeGame: import('./card-magician.js').CardMagicianGame;
    const activeProject: import('./card-magician.js').CardMagicianProject;
    const activeEditorCard: import('./card-magician.js').EditorCard | null;
    const selectedProjectCard: import('./card-magician.js').CardMagicianCard | null;
    const localize: import('./card-magician.js').Localize;
    const log: import('./card-magician.js').Log;
    const createReporter: import('./card-magician.js').CreateReporter;
    const changed: import('./card-magician.js').Changed;
    const dialog: import('./card-magician.js').DialogService;
    const CardMagicianCard: typeof import('./card-magician.js').CardMagicianCard;
    const ReactiveComponent: typeof import('./card-magician.js').ReactiveComponent;
    const Modal: typeof import('./card-magician.js').Modal;
    const CardMagicianGame: typeof import('./card-magician.js').CardMagicianGame;
    const CardMagicianProject: typeof import('./card-magician.js').CardMagicianProject;
    const CardMagicianModule: typeof import('./card-magician.js').CardMagicianModule;
    const CardMagicianExporter: typeof import('./card-magician.js').CardMagicianExporter;
}

export {};
