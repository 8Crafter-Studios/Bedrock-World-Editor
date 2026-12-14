import type { JSX, RefObject, TargetedMouseEvent } from "preact";
import _React, { render, useEffect, useRef } from "preact/compat";
import {
    decompressStructureTemplate,
    entryContentTypeToFormatMap,
    getKeyDisplayName,
    NBTSchemas,
    prettyPrintSNBT,
    prismarineToSNBT,
    type EntryContentTypeFormatData,
} from "mcbe-leveldb";
import NBT from "prismarine-nbt";
import { existsSync, type Dirent } from "node:fs";
import path from "node:path";
// import { ControlledMenu, MenuItem } from "@szhsin/react-menu";
import { LoadingScreenContents } from "../app";
import SearchString from "search-string";
import { PageNavigation } from "../components/PageNavigation";
import type { SearchSyntaxHelpInfo } from "../components/SearchSyntaxHelpMenu";
import SearchSyntaxHelpMenu from "../components/SearchSyntaxHelpMenu";
import EditorWidgetOverlayBar from "../components/EditorWidgetOverlayBar";
import { dialog } from "@electron/remote";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { readdirRecursiveSafe } from "../../src/utils/folderContentsUtils";
import type { ShowSelectOpenTabDialogResult } from "../components/SelectOpenTabDialog";
import showSelectOpenTabDialog from "../components/SelectOpenTabDialog";
import Notice from "../components/Notice";
import { createObservable, stringifyError, type Observable } from "../../src/utils/miscUtils";
import { TabContentsCell_NBTArraySizeLimitExceeded } from "../components/tabContentsCellPresets";

// TODO (Important): Add the updated error screens and checks (and LevelDB open failure/corruption check) that tabs like the Players tab have.
// TODO (Important): Add the more informative loading screen that the Entities tab has.
// OPTIMIZE (Important): Make the async mode threshold for this tab much lower.

// IDEA: Add an import from behavior pack/add-on button.
// IDEA: Add an export to behavior pack button.

/**
 * Props for the {@link StructuresTab} component.
 */
export interface StructuresTabProps {
    tab: TabManagerTab;
}

const structuresTabSearchSyntax: SearchSyntaxHelpInfo = {
    bodyText: (
        <>
            <p>
                Plain text without a filter will be used to search the human-readable LevelDB key (the one displayed in the DB Key column) and non-NBT file
                contents (to search all file contents, use the <code>contents</code>, and to search just the human-readable LevelDB keys, use the{" "}
                <code>dbkey</code> filter).
            </p>
            <p>
                Prefixing text with one of the prefix operators (listed below) will cause it to have that operator applied to it. If you need to have a prefix
                operator outisde of a filter at the beginning of a word or as the first character inside of quotes, you can prefix that with the <code>|</code>{" "}
                operator, as that is the "Any Of" operator, which is the default behavior, and that <code>|</code> will be removed when performing the search.
            </p>
            <p>
                To search for text that includes a colon (":"), space (" "), double quote, or single quote, you can put it inside of quotes (double or single).
                If you are putting quotes inside quotes, make sure to either use a different kind of quote from the one inside the quotes, or escape the quote
                with a backslash ("\").
            </p>
        </>
    ),
    prefixOperators: {
        "|": {
            description:
                "Any Of - Anything without a prefix operator will be added to the Any Of filter. Which means one or more of the filters of that type must match.",
        },
        "-": {
            description: "None Of - None of the filters of that type must match.",
        },
        "^": {
            description: "One Of - Exactly one of the filters of that type must match.",
        },
        "&": {
            description: "All Of - All of the filters of that type must match.",
        },
    },
    filters: {
        dbkey: {
            description: "Searches the human-readable LevelDB key (the one displayed in the DB Key column) for the text.",
        },
        structureid: {
            description: "Searches the structure ID for the text.",
        },
        // TODO
        contents: {
            description: "Searches the LevelDB entry value as SNBT.",
        },
        nbt: {
            description: "Searches the NBT data of entries.",
            extendedDescription: (
                <>
                    <p>Searches the NBT data of entries.</p>
                    <p>
                        Syntax:
                        <code>nbt:StringifiedNBTFilterJSON</code>
                        <br />
                        <br />
                        <code>StringifiedNBTFilterJSON</code> Type:
                        <br />
                        <br />
                        <code class="multiline">{`{
    /**
     * The path to the tag, as it would be in SNBT, not as it is in Prismarine JSON-NBT.
     *
     * @default undefined
     */
    path?: string[];
    /**
     * Whether or not the path should be case-sensitive.
     *
     * @default true
     */
    caseSensitivePath?: boolean;
    /**
     * The key of the tag.
     *
     * @default undefined
     */
    key?: string;
    /**
     * Whether or not the key should be case-sensitive.
     *
     * @default true
     */
    caseSensitiveKey?: boolean;
    /**
     * The type of the tag.
     *
     * @default undefined
     */
    tagType?: "byte" | "short" | "int" | "long" | "float" | "double" | "string" | "list" | "compound" | "byteArray" | "shortArray" | "intArray" | "longArray";
    /**
     * The value of the tag.
     *
     * Will be converted to a string before comparison, this can only match byte, short, int, long, float, double, and string tags.
     *
     * @default undefined
     */
    value?: string | number | bigint;
    /**
     * Whether or not the value should be case-sensitive.
     *
     * @default true
     */
    caseSensitiveValue?: boolean;
}`}</code>
                    </p>
                    <h2>Supported Prefix Operators</h2>
                    <ul>
                        <li>"|" - Any Of</li>
                        <li>"-" - None Of</li>
                        <li>"^" - One Of</li>
                        <li>"&" - All Of</li>
                    </ul>
                    <p style={{ marginTop: 0 }}>
                        <h2>Tips</h2>
                        To generate the value for this filter, you can just run{" "}
                        <code>{`console.log(\`nbt:\${JSON.stringify(JSON.stringify(NBTFilterJSON))}\`)`}</code> in the devtools console in this app, just press{" "}
                        <code>F12</code> to open it (if you don't have an <code>F12</code> key, hold down <code>Left Shift</code> and <code>Left Control</code>,
                        then click <code>Right Control</code> while still holding the other two keys, then press <code>i</code>).
                        <br />
                        Example: <code>{`console.log(\`nbt:\${JSON.stringify(JSON.stringify({ value: "minecraft:wheat_seeds" }))}\`)`}</code>
                    </p>
                </>
            ),
            examples: [
                <p>
                    <code>nbt:{JSON.stringify(JSON.stringify({ value: "minecraft:wheat_seeds" }))}</code> - Searches entries for NBT tags with a value of{" "}
                    <code>minecraft:wheat_seeds</code>.
                </p>,
                <p>
                    <code>|nbt:{JSON.stringify(JSON.stringify({ path: ["Item", "Name"], value: "minecraft:wheat_seeds" }))}</code> - Searches entries for an{" "}
                    <code>Item</code> NBT tag at the root of the entry with a <code>Name</code> tag with a value of <code>minecraft:wheat_seeds</code>.
                </p>,
                <p>
                    <code>
                        nbt:{JSON.stringify(JSON.stringify({ path: ["Rotation", "0"], value: 0 }))} nbt:
                        {JSON.stringify(JSON.stringify({ path: ["Rotation", "1"], value: "0" }))}
                    </code>{" "}
                    - Searches entries for a <code>Rotation</code> NBT tag at the root of the entry with NBT tags at indices <code>0</code> and <code>1</code>{" "}
                    of that tag with at least one having a value of <code>0</code>.
                </p>,
                <p>
                    <code>
                        nbt:{JSON.stringify(JSON.stringify({ path: ["Rotation", "0"], value: 0 }))} |nbt:
                        {JSON.stringify(JSON.stringify({ path: ["Rotation", "1"], value: "0" }))}
                    </code>{" "}
                    - Searches entries for a <code>Rotation</code> NBT tag at the root of the entry with NBT tags at indices <code>0</code> and <code>1</code>{" "}
                    of that tag with at least one having a value of <code>0</code>.
                </p>,
                <p>
                    <code>
                        |nbt:{JSON.stringify(JSON.stringify({ path: ["Rotation", "0"], value: 0 }))} |nbt:
                        {JSON.stringify(JSON.stringify({ path: ["Rotation", "1"], value: "0" }))}
                    </code>{" "}
                    - Searches entries for a <code>Rotation</code> NBT tag at the root of the entry with NBT tags at indices <code>0</code> and <code>1</code>{" "}
                    of that tag with at least one having a value of <code>0</code>.
                </p>,
                <p>
                    <code>
                        ^nbt:{JSON.stringify(JSON.stringify({ path: ["Rotation", "0"], value: 0 }))} ^nbt:
                        {JSON.stringify(JSON.stringify({ path: ["Rotation", "1"], value: "0" }))}
                    </code>{" "}
                    - Searches entries for a <code>Rotation</code> NBT tag at the root of the entry with NBT tags at indices <code>0</code> and <code>1</code>{" "}
                    of that tag exactly one having a value of <code>0</code>.
                </p>,
                <p>
                    <code>
                        &nbt:{JSON.stringify(JSON.stringify({ path: ["Rotation", "0"], value: 0 }))} &nbt:
                        {JSON.stringify(JSON.stringify({ path: ["Rotation", "1"], value: "0" }))}
                    </code>{" "}
                    - Searches entries for a <code>Rotation</code> NBT tag at the root of the entry with NBT tags at indices <code>0</code> and <code>1</code>{" "}
                    of that tag with values of <code>0</code>.
                </p>,
                <p>
                    <code>nbt:{JSON.stringify(JSON.stringify({ key: ["0"], value: 0 }))}</code> - Searches entries for NBT tags with keys of <code>0</code> (ex.
                    a property in a compound with a key of <code>0</code>, or the first item in a list) with values of <code>0</code>.
                </p>,
                <p>
                    <code>^nbt:{JSON.stringify(JSON.stringify({ key: ["0"], value: 0 }))}</code> - Searches for entries that don't have NBT tags with keys of{" "}
                    <code>0</code> with values of <code>0</code>.
                </p>,
                <p>
                    <code>
                        ^nbt:{JSON.stringify(JSON.stringify({ value: "minecraft:wheat_seeds" }))} nbt:{JSON.stringify(JSON.stringify({ key: ["0"], value: 0 }))}
                    </code>{" "}
                    - Searches for entries that don't have NBT tags with values of <code>minecraft:wheat_seeds</code> but do have NBT tags with keys of{" "}
                    <code>0</code> and values of <code>0</code>.
                </p>,
            ],
        },
    },
};

/**
 * The structures tab.
 *
 * This tab is used to manage structures from things such as structure blocks, commands, and the scripting API.
 *
 * @param props The props for the component.
 * @returns The JSX element.
 */
export default function StructuresTab(props: StructuresTabProps): JSX.SpecificElement<"div"> {
    if (!props.tab.db) return <div>The structures sub-tab is not supported for this tab, there is no associated LevelDB.</div>;
    const containerRef: RefObject<HTMLTableElement> = useRef<HTMLTableElement>(null);
    const abortController: AbortController = new AbortController();
    useEffect((): (() => void) => {
        return (): void => {
            abortController.abort(new DOMException("Tab switched.", "AbortError"));
            if (containerRef.current) render(null, containerRef.current);
        };
    });
    getStructuresTabContents(props.tab, abortController.signal).then(
        (element: JSX.Element): void => {
            if (!containerRef.current) return;
            render(null, containerRef.current);
            render(element, containerRef.current);
        },
        (reason: unknown): void => {
            if (reason instanceof DOMException && reason.name === "AbortError" && reason.message === "Tab switched.") return;
            if (containerRef.current) {
                // TODO: Replace this with a better error screen.
                const errorElement: HTMLDivElement = document.createElement("div");
                errorElement.style.color = "red";
                errorElement.style.fontFamily = "monospace";
                errorElement.style.whiteSpace = "pre";
                errorElement.textContent = stringifyError(reason);
                render(null, containerRef.current);
                containerRef.current.replaceChildren("Failed to load data:", errorElement);
            }
            console.error(reason);
        }
    );
    const loadingScreenMessageContainerRef: RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
    if (!props.tab.db.isOpen()) {
        void props.tab.awaitDBOpen!.then(async (): Promise<void> => {
            if (loadingScreenMessageContainerRef.current && !props.tab.cachedDBKeys) {
                const formatter = new Intl.NumberFormat();
                loadingScreenMessageContainerRef.current.textContent = `Reading LevelDB keys${props.tab.loadedCachedDBKeysProgress !== undefined ? `: ${formatter.format(props.tab.loadedCachedDBKeysProgress)}` : ""}...`;
                queueMicrotask(async (): Promise<void> => {
                    await sleep(10);
                    while (!props.tab.cachedDBKeys) {
                        if (!loadingScreenMessageContainerRef.current) return;
                        loadingScreenMessageContainerRef.current.textContent = `Reading LevelDB keys${props.tab.loadedCachedDBKeysProgress !== undefined ? `: ${formatter.format(props.tab.loadedCachedDBKeysProgress)}` : ""}...`;
                        await sleep(10);
                    }
                });
                await props.tab.awaitCachedDBKeys;
                if (loadingScreenMessageContainerRef.current) loadingScreenMessageContainerRef.current.textContent = "";
            }
        });
        return (
            <div style="width: 100%; height: 100%; display: flex; flex-direction: column;" ref={containerRef}>
                <LoadingScreenContents message="Opening the LevelDB..." messageContainerRef={loadingScreenMessageContainerRef} />
            </div>
        );
    }
    if (!props.tab.cachedDBKeys) {
        const formatter = new Intl.NumberFormat();
        queueMicrotask(async (): Promise<void> => {
            await sleep(20);
            while (!props.tab.cachedDBKeys) {
                if (!loadingScreenMessageContainerRef.current) return;
                loadingScreenMessageContainerRef.current.textContent = `Reading LevelDB keys${props.tab.loadedCachedDBKeysProgress !== undefined ? `: ${formatter.format(props.tab.loadedCachedDBKeysProgress)}` : ""}...`;
                await sleep(20);
            }
        });
        void props.tab.awaitCachedDBKeys!.then((): void => {
            if (loadingScreenMessageContainerRef.current) loadingScreenMessageContainerRef.current.textContent = "";
        });
        return (
            <div style="width: 100%; height: 100%; display: flex; flex-direction: column;" ref={containerRef}>
                <LoadingScreenContents
                    message={`Reading LevelDB keys${props.tab.loadedCachedDBKeysProgress !== undefined ? `: ${formatter.format(props.tab.loadedCachedDBKeysProgress)}` : ""}...`}
                    messageContainerRef={loadingScreenMessageContainerRef}
                />
            </div>
        );
    }
    return (
        <div style="width: 100%; height: 100%; display: flex; flex-direction: column;" ref={containerRef}>
            <LoadingScreenContents messageContainerRef={loadingScreenMessageContainerRef} />
        </div>
    );
}

interface KeyData {
    rawKey: Buffer;
    displayKey: string;
    data?:
        | {
              parsed: NBTSchemas.NBTSchemaTypes.StructureTemplate & Pick<NBT.NBT, "name">;
              type: NBT.NBTFormat;
              metadata: NBT.Metadata;
          }
        | null
        | undefined;
    dataMissingReason?: "too_large" | undefined;
}

async function getStructuresTabContents(tab: TabManagerTab, signal: AbortSignal): Promise<JSX.Element> {
    if (!tab.db) return <div>The structures sub-tab is not supported for this tab, there is no associated LevelDB.</div>;
    if (!tab.db.isOpen() && !((await tab.awaitDBOpen) ?? true)) {
        if (tab.errorDueToEncryptedLevelDB) {
            return (
                <Notice
                    title="Encrypted LevelDB"
                    subtitle="The LevelDB is encrypted. The app cannot open encrypted LevelDBs."
                    detail="If this world is from a marketplace template, that would cause the LevelDB to be encrypted."
                    image="access_denied"
                />
            );
        }
        if (
            tab.errorOnDBOpen instanceof Error &&
            tab.errorOnDBOpen.name === "Error" &&
            (tab.errorOnDBOpen.message.startsWith("Corruption: ") || tab.errorOnDBOpen.message.startsWith("Error: Corruption: "))
        ) {
            return (
                <div style="display: flex; width: -webkit-fill-available; height: -webkit-fill-available; overflow: auto; flex: 1; flex-direction: column; align-items: center; justify-content: start;">
                    <Notice title="Corrupted LevelDB" subtitle="The LevelDB is corrupted." detail={null} image="connection_error" style={{ height: "auto" }} />
                    <div style={{ color: "red", fontFamily: "monospace", whiteSpace: "pre" }}>{stringifyError(tab.errorOnDBOpen)}</div>
                </div>
            );
        }
        return (
            <div style="display: flex; width: -webkit-fill-available; height: -webkit-fill-available; overflow: auto; flex: 1; flex-direction: column; align-items: center; justify-content: start;">
                <Notice
                    title="LevelDB Error"
                    subtitle="An error has occurred while opening the LevelDB."
                    detail={null}
                    image="generic_error"
                    style={{ height: "auto" }}
                />
                <div style={{ color: "red", fontFamily: "monospace", whiteSpace: "pre" }}>{stringifyError(tab.errorOnDBOpen)}</div>
            </div>
        );
    }
    if (!tab.cachedDBKeys) await tab.awaitCachedDBKeys!;
    signal.throwIfAborted();
    if (tab.corruptedDBError) {
        return (
            <div style="display: flex; width: -webkit-fill-available; height: -webkit-fill-available; overflow: auto; flex: 1; flex-direction: column; align-items: center; justify-content: start;">
                <Notice title="Corrupted LevelDB" subtitle="The LevelDB is corrupted." detail={null} image="connection_error" style={{ height: "auto" }} />
                <div style={{ color: "red", fontFamily: "monospace", whiteSpace: "pre" }}>{stringifyError(tab.corruptedDBError)}</div>
            </div>
        );
    }
    const rawKeys: Buffer[] = tab.cachedDBKeys!.StructureTemplate;
    const asyncMode: boolean =
        "__FORCE_ASYNC_KEY_MODE__" in window ? !!window.__FORCE_ASYNC_KEY_MODE__
        : config.useAsyncModeInEntryViews === "auto" ?
            rawKeys.length >= config.asyncModeEntryThreshold ||
            Object.values(tab.cachedDBKeys!).reduce((a: number, b: Buffer[]): number => a + b.length, 0) >= config.asyncModeTotalKeyCountThreshold
        :   config.useAsyncModeInEntryViews;
    let keys: KeyData[] = await Promise.all(
        rawKeys.map(async (key: Buffer): Promise<KeyData> => {
            const rawData: Buffer | null = await tab.db!.get(key);
            if (!rawData) return { rawKey: key, displayKey: getKeyDisplayName(key), data: null };
            let data: NonNullable<KeyData["data"]>;
            try {
                const parsedData = await NBT.parseAs(rawData, "little", { noArraySizeCheck: false /* true */ /* TODO: Maybe add an option for this. */ });
                data = {
                    parsed: (await decompressStructureTemplate(
                        parsedData.data as NBTSchemas.NBTSchemaTypes.StructureTemplate & Pick<NBT.NBT, "name">
                    )) as NBTSchemas.NBTSchemaTypes.StructureTemplate & Pick<NBT.NBT, "name">,
                    type: parsedData.type,
                    metadata: parsedData.metadata,
                };
            } catch (e) {
                if (e instanceof Error && e.message.includes("array size is abnormally large, not reading: ")) {
                    const value: number = Number(
                        e.message.slice(
                            e.message.indexOf("array size is abnormally large, not reading: ") + "array size is abnormally large, not reading: ".length
                        )
                    );
                    if (!Number.isNaN(value) && rawData.length > value) {
                        return { rawKey: key, displayKey: getKeyDisplayName(key), data: null, dataMissingReason: "too_large" };
                    }
                }
                try {
                    const parsedData = (await NBT.parse(rawData)) as Omit<NonNullable<KeyData["data"]>, "parsed"> & {
                        parsed: NBTSchemas.NBTSchemaTypes.StructureTemplateRaw & Pick<NBT.NBT, "name">;
                    };
                    data = {
                        ...parsedData,
                        parsed: (await decompressStructureTemplate(parsedData.parsed)) as NBTSchemas.NBTSchemaTypes.StructureTemplate & Pick<NBT.NBT, "name">,
                    };
                } catch {
                    return { rawKey: key, displayKey: getKeyDisplayName(key), data: null };
                }
            }
            return {
                rawKey: key,
                displayKey: getKeyDisplayName(key),
                data,
            };
        })
    );
    let targetKeys: KeyData[] = keys;
    // globalThis.a = keys;
    let mode: ConfigConstants.views.Structures.StructuresTabMode = config.views.structures.mode;
    let currentUpdateTablesContentsFunction: ((reloadData: boolean) => Promise<void>) | null = null;
    let emptyTablesContents: JSX.Element[][] =
        asyncMode ?
            [[]]
        :   await Promise.all(
                ConfigConstants.views.Structures.structuresTabModeToSectionIDs[mode].map(
                    async (sectionID: (typeof ConfigConstants.views.Structures.structuresTabModeToSectionIDs)[typeof mode][number]): Promise<JSX.Element[]> =>
                        await getStructuresTabContentsRows({
                            tab,
                            keys,
                            // eslint-disable-next-line @typescript-eslint/restrict-template-expressions -- There is only one section atm, if another section is ever added, remove this disable comment.
                            mode: sectionID === null ? mode : `${mode}_${sectionID}`,
                            get updateTablesContents(): ((reloadData: boolean) => Promise<void>) | null {
                                return currentUpdateTablesContentsFunction;
                            },
                        })
                )
            );
    let tablesContents: JSX.Element[][] = emptyTablesContents;
    function Contents(): JSX.Element {
        const tablesContainerRef: RefObject<HTMLTableElement> = useRef<HTMLTableElement>(null);
        const loadingScreenMessageContainerRef: RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
        const searchRefs = {
            searchAreaContainer: useRef<HTMLDivElement>(null),
            searchTextBox: useRef<HTMLInputElement>(null),
            searchTextBoxErrorPopup: useRef<HTMLDivElement>(null),
            searchButton: useRef<HTMLButtonElement>(null),
            helpButton: useRef<HTMLButtonElement>(null),
        };
        // const viewOptionsRefs = {
        //     viewOptionsContainer: useRef<HTMLDivElement>(null),
        //     viewOptionsTabbedSelector: useRef<HTMLDivElement>(null),
        // };
        async function getTablesContentsInRange(sectionIndex: number, start: number, end: number): Promise<JSX.Element[]> {
            const sectionID: (typeof ConfigConstants.views.Structures.structuresTabModeToSectionIDs)[typeof mode][number] =
                ConfigConstants.views.Structures.structuresTabModeToSectionIDs[mode][sectionIndex]!;
            return await getStructuresTabContentsRows({
                tab,
                keys: await Promise.all(
                    targetKeys.slice(start, end).map(
                        async (key: KeyData): Promise<KeyData> => ({
                            ...key,
                            data: (await NBT.parse((await tab.db!.get(key.rawKey))!)
                                .then(async (parsedData) => {
                                    return {
                                        ...parsedData,
                                        parsed: await decompressStructureTemplate(
                                            (
                                                parsedData as Omit<NonNullable<KeyData["data"]>, "parsed"> & {
                                                    parsed: NBTSchemas.NBTSchemaTypes.StructureTemplateRaw & Pick<NBT.NBT, "name">;
                                                }
                                            ).parsed
                                        ),
                                    };
                                })
                                .catch((): null => null)) as KeyData["data"],
                        })
                    )
                ),
                // eslint-disable-next-line @typescript-eslint/restrict-template-expressions -- There is only one section atm, if another section is ever added, remove this disable comment.
                mode: sectionID === null ? mode : `${mode}_${sectionID}`,
                get updateTablesContents(): ((reloadData: boolean) => Promise<void>) | null {
                    return currentUpdateTablesContentsFunction;
                },
            });
        }
        async function _loadTablesContentsInRange(sectionIndex: number, start: number, end: number): Promise<void> {
            if (!asyncMode) return;
            // const sectionID: (typeof ConfigConstants.views.Structures.structuresTabModeToSectionIDs)[typeof mode][number] =
            //     ConfigConstants.views.Structures.structuresTabModeToSectionIDs[mode][sectionIndex]!;
            tablesContents = [...tablesContents];
            tablesContents[sectionIndex] = [...emptyTablesContents[sectionIndex]!];
            tablesContents[sectionIndex].splice(start, end - start, ...(await getTablesContentsInRange(sectionIndex, start, end)));
        }
        function getSectionEntryCounts(): number[] {
            return ConfigConstants.views.Structures.structuresTabModeToSectionIDs[mode].map(
                (sectionID: (typeof ConfigConstants.views.Structures.structuresTabModeToSectionIDs)[typeof mode][number]): number => {
                    switch (sectionID) {
                        case null:
                            return targetKeys.length;
                        default:
                            return NaN;
                    }
                }
            );
        }
        function TablesContents(): JSX.Element {
            const localTablesContents: Observable<JSX.Element[][]> = createObservable([[]]);
            if (asyncMode) {
                // TODO: Add an error handler to this.
                void Promise.all(
                    ConfigConstants.views.Maps.mapsTabModeToSectionIDs[mode].map(
                        async (
                            _sectionID: (typeof ConfigConstants.views.Maps.mapsTabModeToSectionIDs)[typeof mode][number],
                            index: number
                        ): Promise<JSX.Element[]> => await getTablesContentsInRange(index, 0, 20)
                    )
                ).then((tablesContents: JSX.Element[][]): void => {
                    localTablesContents.set(tablesContents);
                });
            }
            return (
                <>
                    {...ConfigConstants.views.Structures.structuresTabModeToSectionIDs[mode].map(
                        (
                            sectionID: (typeof ConfigConstants.views.Structures.structuresTabModeToSectionIDs)[typeof mode][number],
                            index: number
                        ): JSX.Element => {
                            function Test1(): JSX.Element {
                                const bodyRef: RefObject<HTMLTableSectionElement> = useRef<HTMLTableSectionElement>(null);
                                useEffect((): (() => void) => {
                                    return (): void => {
                                        if (bodyRef.current) render(null, bodyRef.current);
                                    };
                                });
                                localTablesContents.observe((tablesContents: JSX.Element[][]): void => {
                                    if (!asyncMode || !bodyRef.current) return;
                                    render(null, bodyRef.current);
                                    render(<>{...tablesContents[index]!}</>, bodyRef.current);
                                });
                                // const [columnHeadersContextMenu_isOpen, columnHeadersContextMenu_setOpen] = useState(false);
                                // const [columnHeadersContextMenu_anchorPoint, columnHeadersContextMenu_setAnchorPoint] = useState({ x: 0, y: 0 });
                                const headerName = ConfigConstants.views.Structures.structuresTabModeSectionHeaderNames[mode][index];
                                const sectionMode: ConfigConstants.views.Structures.StructuresTabSectionMode =
                                    // eslint-disable-next-line @typescript-eslint/restrict-template-expressions -- There is only one section atm, if another section is ever added, remove this disable comment.
                                    sectionID === null ? mode : `${mode}_${sectionID}`;
                                return (
                                    <>
                                        {/* TO-DO: Add in this context menu once the bug with it is fixed. https://github.com/szhsin/react-menu/issues/1591 */}
                                        {/* <ControlledMenu
                                            anchorPoint={columnHeadersContextMenu_anchorPoint}
                                            state={columnHeadersContextMenu_isOpen ? "open" : "closed"}
                                            direction="right"
                                            onClose={(): void => void columnHeadersContextMenu_setOpen(false)}
                                        >
                                            <MenuItem>Cut</MenuItem>
                                            <MenuItem>Copy</MenuItem>
                                            <MenuItem>Paste</MenuItem>
                                        </ControlledMenu> */}
                                        <table class="nsel" style="flex: 1; overflow: auto; margin: 5px;">
                                            <thead>
                                                {headerName && (
                                                    <tr>
                                                        <th colSpan={ConfigConstants.views.Structures.structuresTabModeToColumnIDs[sectionMode].length}>
                                                            {headerName}
                                                        </th>
                                                    </tr>
                                                )}
                                                <tr
                                                /* onContextMenu={(event: JSX.TargetedMouseEvent<HTMLTableRowElement>): void => {
                                                        if (typeof document.hasFocus === "function" && !document.hasFocus()) return;

                                                        event.preventDefault();
                                                        columnHeadersContextMenu_setAnchorPoint({ x: event.clientX, y: event.clientY });
                                                        columnHeadersContextMenu_setOpen(true);
                                                    }} */
                                                >
                                                    {...config.views.structures.modeSettings[mode].columns.map(
                                                        (
                                                            columnID: (typeof ConfigConstants.views.Structures.structuresTabModeToColumnIDs)[typeof sectionMode][number]
                                                        ): JSX.SpecificElement<"th"> => {
                                                            const displayName = ConfigConstants.views.Structures.columnIDToDisplayName[columnID];
                                                            return (
                                                                <th>
                                                                    {typeof displayName === "string" ?
                                                                        displayName
                                                                    :   (displayName as { optionLabel: string; headerLabel: string }).headerLabel}
                                                                </th>
                                                            );
                                                        }
                                                    )}
                                                </tr>
                                            </thead>
                                            <tbody ref={bodyRef}>{...tablesContents[index]!.slice(0, 20)}</tbody>
                                            <tfoot>
                                                <tr class="table-footer-row-page-navigation">
                                                    <td colSpan={ConfigConstants.views.Structures.structuresTabModeToColumnIDs[sectionMode].length}>
                                                        <PageNavigation
                                                            totalPages={Math.ceil(getSectionEntryCounts()[index]! / 20)}
                                                            onPageChange={async (page: number): Promise<void> => {
                                                                if (!bodyRef.current) return;
                                                                if (asyncMode) {
                                                                    localTablesContents.get()[index] = await getTablesContentsInRange(
                                                                        index,
                                                                        (page - 1) * 20,
                                                                        page * 20
                                                                    );
                                                                }
                                                                render(null, bodyRef.current);
                                                                render(
                                                                    <>
                                                                        {...asyncMode ?
                                                                            localTablesContents.get()[index]!
                                                                        :   tablesContents[index]!.slice((page - 1) * 20, page * 20)}
                                                                    </>,
                                                                    bodyRef.current
                                                                );
                                                            }}
                                                        />
                                                    </td>
                                                </tr>
                                            </tfoot>
                                        </table>
                                    </>
                                );
                            }
                            return <Test1 />;
                        }
                    )}
                </>
            );
        }
        const query: Omit<TabManagerTab_LevelDBSearchQuery<true>, "searchTargets"> & {
            searchTargets: {
                key: Buffer<ArrayBufferLike>;
                displayKey: string;
                value:
                    | {
                          parsed: NBT.NBT;
                          type: NBT.NBTFormat;
                          metadata: NBT.Metadata;
                      }
                    | (() => Promise<{ parsed: NBT.NBT; type: NBT.NBTFormat; metadata: NBT.Metadata } | null | undefined>)
                    | null
                    | undefined;
                valueType:
                    | {
                          readonly type: "NBT";
                      }
                    | Extract<EntryContentTypeFormatData, { type: "custom"; resultType: "JSONNBT" }>;
                contentType: "StructureTemplate";
                data: KeyData;
                searchableContents: string[];
            }[];
        } = {
            searchTargets: keys.map(
                (key: KeyData) =>
                    ({
                        key: key.rawKey,
                        displayKey: key.displayKey,
                        value:
                            asyncMode ?
                                async (): Promise<NonNullable<KeyData["data"]>> =>
                                    (await NBT.parse((await tab.db!.get(key.rawKey))!).then(async (parsedData) => {
                                        return {
                                            ...parsedData,
                                            parsed: await decompressStructureTemplate(
                                                (
                                                    parsedData as Omit<NonNullable<KeyData["data"]>, "parsed"> & {
                                                        parsed: NBTSchemas.NBTSchemaTypes.StructureTemplateRaw & Pick<NBT.NBT, "name">;
                                                    }
                                                ).parsed
                                            ),
                                        };
                                    })) as NonNullable<KeyData["data"]>
                            :   key.data!,
                        valueType: entryContentTypeToFormatMap.StructureTemplate,
                        contentType: "StructureTemplate",
                        data: key,
                        searchableContents: [
                            key.displayKey,
                            ((): string => {
                                try {
                                    // return prettyPrintSNBT(prismarineToSNBT(key.data.parsed), { indent: 0 });
                                    // Disable directly searching SNBT.
                                    return "";
                                } catch {
                                    return "";
                                }
                            })(),
                        ],
                        customDataFields: {
                            structureid: key.displayKey.replace(/^structuretemplate_/, ""),
                            // TODO: Uncomment the below line and implement a search query for checking for entries with invalid data.
                            // hasInvalidData: key.data === null,
                            contents:
                                asyncMode ?
                                    async (): Promise<string> => {
                                        try {
                                            return prettyPrintSNBT(
                                                prismarineToSNBT(
                                                    (
                                                        await NBT.parse((await tab.db!.get(key.rawKey))!).then(async (parsedData) => {
                                                            return {
                                                                ...parsedData,
                                                                parsed: await decompressStructureTemplate(
                                                                    (
                                                                        parsedData as Omit<NonNullable<KeyData["data"]>, "parsed"> & {
                                                                            parsed: NBTSchemas.NBTSchemaTypes.StructureTemplateRaw & Pick<NBT.NBT, "name">;
                                                                        }
                                                                    ).parsed
                                                                ),
                                                            };
                                                        })
                                                    ).parsed
                                                ),
                                                { indent: 0 }
                                            );
                                        } catch {
                                            return "";
                                        }
                                    }
                                :   ((): string => {
                                        if (key.data === null) return "";
                                        try {
                                            return prettyPrintSNBT(prismarineToSNBT(key.data!.parsed), { indent: 0 });
                                        } catch {
                                            return "";
                                        }
                                    })(),
                        },
                    }) as const satisfies NonNullable<TabManagerTab_LevelDBSearchQuery<true>["searchTargets"]>[number]
            ),
        };
        async function updateTablesContents(reloadData: boolean): Promise<void> {
            // TODO: Add an error handler to this function.
            if (!tablesContainerRef.current) return;
            if (reloadData) {
                mode = config.views.structures.mode;
                console.debug(query);
                if (asyncMode) {
                    targetKeys =
                        Object.keys(query).length > 1 ?
                            await (async (): Promise<KeyData[]> => {
                                const iterator = tab.dbSearch!.searchAsync(query, true);
                                let i: number = 0;
                                let t: number = Date.now();
                                const results: KeyData[] = [];
                                const formatter = new Intl.NumberFormat();
                                for await (const value of iterator) {
                                    i++;
                                    if (t + 15 < Date.now()) {
                                        if (loadingScreenMessageContainerRef.current) {
                                            loadingScreenMessageContainerRef.current.textContent = `Searching LevelDB: ${formatter.format(i)}/${formatter.format(keys.length)} (${formatter.format(results.length)} results)...`;
                                        }
                                        signal.throwIfAborted();
                                        await sleep(5);
                                        t = Date.now();
                                    }
                                    if (!value) continue;
                                    if (typeof value === "number") {
                                        i += value - 1;
                                        continue;
                                    }
                                    results.push(value.originalObject.data);
                                }
                                return results;
                            })()
                        :   keys;
                } else {
                    emptyTablesContents = await Promise.all(
                        ConfigConstants.views.Structures.structuresTabModeToSectionIDs[mode].map(
                            async (
                                sectionID: (typeof ConfigConstants.views.Structures.structuresTabModeToSectionIDs)[typeof mode][number]
                            ): Promise<JSX.Element[]> =>
                                await getStructuresTabContentsRows({
                                    tab,
                                    keys:
                                        Object.keys(query).length > 1 ?
                                            tab
                                                .dbSearch!.search(query)
                                                .toArray()
                                                .map((key): KeyData => key.originalObject.data)
                                        :   keys,
                                    // eslint-disable-next-line @typescript-eslint/restrict-template-expressions -- There is only one section atm, if another section is ever added, remove this disable comment.
                                    mode: sectionID === null ? mode : `${mode}_${sectionID}`,
                                    get updateTablesContents(): ((reloadData: boolean) => Promise<void>) | null {
                                        return currentUpdateTablesContentsFunction;
                                    },
                                })
                        )
                    );
                    tablesContents = emptyTablesContents;
                }
            }
            render(null, tablesContainerRef.current);
            render(<TablesContents />, tablesContainerRef.current);
        }
        currentUpdateTablesContentsFunction = updateTablesContents;
        useEffect((): (() => void) => {
            function onModeChanged(): void {
                void updateTablesContents(true);
            }
            function onSimpleModeColumnsChanged(): void {
                if (mode !== "simple") return;
                void updateTablesContents(false);
            }
            config.on("settingChanged:views.structures.mode", onModeChanged);
            config.on("settingChanged:views.structures.modeSettings.simple.columns", onSimpleModeColumnsChanged);
            return (): void => {
                config.off("settingChanged:views.structures.mode", onModeChanged);
                config.off("settingChanged:views.structures.modeSettings.simple.columns", onSimpleModeColumnsChanged);
                if (tablesContainerRef.current) render(null, tablesContainerRef.current);
            };
        });
        let lastHideErrorPopupFunction: (() => void) | undefined;
        return (
            <>
                {/* <div
                    class="widget-overlay-bar widget-overlay-bar-transparent"
                    style="display: flex; flex-direction: row;"
                    ref={viewOptionsRefs.viewOptionsContainer}
                >
                    <div class="widget-overlay tabbed-selector" ref={viewOptionsRefs.viewOptionsTabbedSelector}>
                        <button
                            type="button"
                            class={mode === "simple" ? "selected" : ""}
                            onClick={(event: JSX.TargetedMouseEvent<HTMLButtonElement>): void => {
                                if (event.currentTarget.classList.contains("selected")) return;
                                $(event.currentTarget).siblings("button").removeClass("selected");
                                $(event.currentTarget).addClass("selected");
                                config.views.structures.mode = "simple";
                            }}
                        >
                            Simple
                        </button>
                    </div>
                </div> */}
                <EditorWidgetOverlayBar>
                    <div class="widget-overlay tabbed-selector">
                        <button
                            type="button"
                            title="Import Structures"
                            onClick={async (): Promise<void> => {
                                const result: Electron.OpenDialogReturnValue = await dialog.showOpenDialog(getCurrentWindow(), {
                                    title: "Import Structures",
                                    buttonLabel: "Import",
                                    filters: [
                                        { name: "mcstructure", extensions: ["mcstructure"] },
                                        // { name: "Java Structure", extensions: ["nbt", "schem", "schematic"] }, // TODO
                                        { name: "All", extensions: ["*"] },
                                    ],
                                    message: "Select the structure files to import.",
                                    properties: ["openFile", "multiSelections", "showHiddenFiles", "treatPackageAsDirectory"],
                                });
                                if (result.canceled) return;
                                const failedImports: [filePath: string, error?: any][] = [];
                                const importPromises: Promise<void>[] = [];
                                for (const filePath of result.filePaths) {
                                    try {
                                        const fileData: Buffer = await readFile(filePath);
                                        let structureData: { type: NBT.NBTFormat; parsed: NBT.NBT };
                                        try {
                                            const parsedData = await NBT.parseAs(fileData, "little", { noArraySizeCheck: true });
                                            structureData = { type: parsedData.type, parsed: parsedData.data };
                                        } catch {
                                            try {
                                                const parsedData = await NBT.parseAs(fileData, "big", { noArraySizeCheck: true });
                                                structureData = { type: parsedData.type, parsed: parsedData.data };
                                            } catch {
                                                // REVIEW: Maybe there should be handling for littleVarint here too.
                                                const parsedData = await NBT.parse(fileData);
                                                structureData = { type: parsedData.type, parsed: parsedData.parsed };
                                            }
                                        }
                                        if (structureData.type === "little") {
                                            function checkIsBedrock_mcstructure(): boolean {
                                                const structure = structureData.parsed as NBTSchemas.NBTSchemaTypes.StructureTemplate & NBT.NBT;
                                                if (!structure) return false;
                                                if (structure.type !== "compound") return false;
                                                if (typeof structure.value !== "object") return false;
                                                if (structure.value.format_version?.value !== 1 && structure.value.format_version?.value !== 2) return false;
                                                if (structure.value.size?.type !== "list") return false;
                                                if (structure.value.size.value.value?.length !== 3) return false;
                                                if (!structure.value.structure?.value) return false;
                                                return true;
                                            }
                                            if (checkIsBedrock_mcstructure()) {
                                                const key: Buffer<ArrayBuffer> = Buffer.from(
                                                    `structuretemplate_mystructure:${path.parse(filePath).name}`,
                                                    "binary"
                                                );
                                                importPromises.push(
                                                    tab
                                                        .db!.put(key, fileData)
                                                        .then((success: boolean): void => {
                                                            if (success) {
                                                                tab.cachedDBKeys?.StructureTemplate?.push(key);
                                                                tab.setLevelDBIsModified();
                                                            }
                                                        })
                                                        .catch((e: unknown): void => void failedImports.push([filePath, e]))
                                                );
                                            } else {
                                                failedImports.push([filePath, new Error("Unsupported Structure Format")]);
                                            }
                                        } else {
                                            dialog.showErrorBox(
                                                "Unsupported Structure Format",
                                                `The structure format of the file at ${filePath} is not supported yet.`
                                            );
                                        }
                                    } catch (e) {
                                        failedImports.push([filePath, e]);
                                    }
                                }
                                await Promise.all(importPromises);
                                if (failedImports.length > 0) {
                                    console.error("Failed to import some structures:", failedImports);
                                    void dialog
                                        .showMessageBox(getCurrentWindow(), {
                                            type: "error",
                                            title: "Failed to Import Some Structures",
                                            message: `Failed to import ${failedImports.length} structure(s).`,
                                            buttons: ["OK", "Details"],
                                            noLink: true,
                                            cancelId: 0,
                                            defaultId: 0,
                                        })
                                        .then((result: Electron.MessageBoxReturnValue): void => {
                                            if (result.response === 1) {
                                                dialog.showErrorBox("Failed to Import Structures", failedImports.map((f) => `${f[0]}\n\n${f[1]}`).join("\n\n"));
                                            }
                                        });
                                }
                            }}
                        >
                            <img
                                src="resource://images/ui/glyphs/upload_glyph.png"
                                class="invert_on_light_theme"
                                style={{ width: "16px", imageRendering: "pixelated", margin: "-3.5px 5px -3.5px 0" }}
                                aria-hidden="true"
                            />
                            Import Structures
                        </button>
                    </div>
                    <div class="widget-overlay tabbed-selector">
                        <button
                            type="button"
                            title="Import Structure Folders"
                            onClick={async (): Promise<void> => {
                                const fileExtensionFilterEnabled: boolean = true;
                                const result: Electron.OpenDialogReturnValue = await dialog.showOpenDialog(getCurrentWindow(), {
                                    title: "Import Structure Folders",
                                    buttonLabel: "Import",
                                    message: "Select the structure folders to import.",
                                    properties: ["openDirectory", "multiSelections", "showHiddenFiles", "treatPackageAsDirectory"],
                                });
                                if (result.canceled) return;
                                const failedImports: [filePath: string, error?: any][] = [];
                                const importPromises: Promise<void>[] = [];
                                for (const folderPath of result.filePaths) {
                                    if (!existsSync(folderPath)) continue;
                                    importPromises.push(
                                        (async function importStructuresFromFolder(): Promise<void> {
                                            const innerImportPromises: Promise<void>[] = [];
                                            const filePaths: Dirent[] = await readdirRecursiveSafe(folderPath);
                                            for (const filePathDirent of filePaths) {
                                                if (!filePathDirent.isFile()) continue;
                                                if (
                                                    fileExtensionFilterEnabled &&
                                                    !["mcstructure" /* , "nbt", "schem", "schematic" */].includes(
                                                        path.extname(filePathDirent.name).toLowerCase().slice(1)
                                                    )
                                                ) {
                                                    continue;
                                                }
                                                const filePath: string = path.join(filePathDirent.parentPath, filePathDirent.name);
                                                const relativePath: string = path.relative(folderPath, filePath).replaceAll("\\", "/");
                                                const structureID: string = `structuretemplate_${
                                                    relativePath.includes("/") ? relativePath.split("/")[0] : "mystructure"
                                                }:${relativePath.includes("/") ? relativePath.split("/").slice(1).join("/") : relativePath}`.replace(
                                                    /\.[^.\\/]+$/,
                                                    ""
                                                );
                                                try {
                                                    const fileData: Buffer = await readFile(filePath);
                                                    let structureData: { type: NBT.NBTFormat; parsed: NBT.NBT };
                                                    try {
                                                        const parsedData = await NBT.parseAs(fileData, "little", { noArraySizeCheck: true });
                                                        structureData = { type: parsedData.type, parsed: parsedData.data };
                                                    } catch {
                                                        try {
                                                            const parsedData = await NBT.parseAs(fileData, "big", { noArraySizeCheck: true });
                                                            structureData = { type: parsedData.type, parsed: parsedData.data };
                                                        } catch {
                                                            // REVIEW: Maybe there should be handling for littleVarint here too.
                                                            const parsedData = await NBT.parse(fileData);
                                                            structureData = { type: parsedData.type, parsed: parsedData.parsed };
                                                        }
                                                    }
                                                    if (structureData.type === "little") {
                                                        function checkIsBedrock_mcstructure(): boolean {
                                                            const structure = structureData.parsed as NBTSchemas.NBTSchemaTypes.StructureTemplate & NBT.NBT;
                                                            if (!structure) return false;
                                                            if (structure.type !== "compound") return false;
                                                            if (typeof structure.value !== "object") return false;
                                                            if (structure.value.format_version?.value !== 1 && structure.value.format_version?.value !== 2) {
                                                                return false;
                                                            }
                                                            if (structure.value.size?.type !== "list") return false;
                                                            if (structure.value.size.value.value?.length !== 3) return false;
                                                            if (!structure.value.structure?.value) return false;
                                                            return true;
                                                        }
                                                        if (checkIsBedrock_mcstructure()) {
                                                            const key: Buffer<ArrayBuffer> = Buffer.from(structureID, "binary");
                                                            innerImportPromises.push(
                                                                tab
                                                                    .db!.put(key, fileData)
                                                                    .then((success: boolean): void => {
                                                                        if (success) {
                                                                            tab.cachedDBKeys?.StructureTemplate?.push(key);
                                                                            tab.setLevelDBIsModified();
                                                                        }
                                                                    })
                                                                    .catch((e: unknown): void => void failedImports.push([filePath, e]))
                                                            );
                                                        } else {
                                                            failedImports.push([filePath, new Error("Unsupported Structure Format")]);
                                                        }
                                                    } else {
                                                        failedImports.push([filePath, new Error("Unsupported Structure Format")]);
                                                    }
                                                } catch (e) {
                                                    failedImports.push([filePath, e]);
                                                }
                                            }
                                            await Promise.all(innerImportPromises);
                                        })()
                                    );
                                }
                                await Promise.all(importPromises);
                                if (failedImports.length > 0) {
                                    console.error("Failed to import some structures:", failedImports);
                                    void dialog
                                        .showMessageBox(getCurrentWindow(), {
                                            type: "error",
                                            title: "Failed to Import Some Structures",
                                            message: `Failed to import ${failedImports.length} structure(s).`,
                                            buttons: ["OK", "Details"],
                                            noLink: true,
                                            cancelId: 0,
                                            defaultId: 0,
                                        })
                                        .then((result: Electron.MessageBoxReturnValue): void => {
                                            if (result.response === 1) {
                                                dialog.showErrorBox(
                                                    "Failed to Import Some Structures",
                                                    failedImports.map((f) => `${f[0]}\n\n${f[1]}`).join("\n\n")
                                                );
                                            }
                                        });
                                } else {
                                    console.log("Successfully imported all structures.");
                                }
                            }}
                        >
                            <img
                                src="resource://images/ui/glyphs/upload_glyph.png"
                                class="invert_on_light_theme"
                                style={{ width: "16px", imageRendering: "pixelated", margin: "-3.5px 5px -3.5px 0" }}
                                aria-hidden="true"
                            />
                            Import Structure Folders
                        </button>
                    </div>
                    <div class="widget-overlay tabbed-selector">
                        <button
                            type="button"
                            title="Export Structures"
                            onClick={async (): Promise<void> => {
                                // IDEA: Add a way to specify the output format (as in v1, v2, v2.1 (uncompressed), or v2.1 (zlib-compressed)).
                                const result: Electron.OpenDialogReturnValue = await dialog.showOpenDialog(getCurrentWindow(), {
                                    title: "Export Structures",
                                    buttonLabel: "Export",
                                    message: "Select a folder to export the structures to.",
                                    properties: ["openDirectory", "showHiddenFiles", "treatPackageAsDirectory"],
                                });
                                if (result.canceled) return;
                                if (!existsSync(result.filePaths[0]!)) await mkdir(result.filePaths[0]!, { recursive: true });
                                // TODO: Add an option to toggle this.
                                const filterExportsBySearchQuery: boolean = true;
                                // TODO: Add an option to toggle this.
                                const refreshBeforeExporting: boolean = false;
                                if (refreshBeforeExporting) {
                                    await tab.refreshCachedDBKeys();
                                    const targetKeysIsKeys: boolean = targetKeys === keys;
                                    void keys;
                                    // eslint-disable-next-line require-atomic-updates -- This is a false positive.
                                    keys = await Promise.all(
                                        rawKeys.map(
                                            async (key: Buffer): Promise<KeyData> => ({
                                                rawKey: key,
                                                displayKey: getKeyDisplayName(key),
                                                data: (await NBT.parse((await tab.db!.get(key))!)) as KeyData["data"],
                                            })
                                        )
                                    );
                                    void targetKeys;
                                    if (targetKeysIsKeys) targetKeys = keys;
                                }
                                const structureKeys: KeyData[] =
                                    filterExportsBySearchQuery && Object.keys(query).length > 1 ?
                                        tab
                                            .dbSearch!.search(query)
                                            .toArray()
                                            .map((key): KeyData => key.originalObject.data)
                                    :   keys;
                                const failedExports: [filePath: string, error?: any][] = [];
                                await Promise.all(
                                    structureKeys.map(async function exportStructureToFile(key: KeyData): Promise<void> {
                                        try {
                                            const stringKey: string = key.rawKey.toString("utf-8");
                                            const destinationPath: string = `${
                                                stringKey.startsWith("structuretemplate_mystructure:") ? "" : (
                                                    `${stringKey.replace(/^structuretemplate_/, "").split(":")[0]}/`
                                                )
                                            }${stringKey.replace(/^structuretemplate_[^:]*:/, "")}.mcstructure`.replace(
                                                /[:*?"<>|\x00-\x1F]/g,
                                                (char: string): string => {
                                                    return `%${char.charCodeAt(0).toString(16).padStart(2, "0")}`;
                                                }
                                            );
                                            if (!existsSync(path.dirname(path.join(result.filePaths[0]!, destinationPath)))) {
                                                await mkdir(path.join(result.filePaths[0]!, path.dirname(destinationPath)), { recursive: true });
                                            }
                                            const data: Buffer | null = await tab.db!.get(key.rawKey);
                                            if (!data) throw new ReferenceError(`Entry not found: ${stringKey}`);
                                            await writeFile(path.join(result.filePaths[0]!, destinationPath), data);
                                        } catch (e) {
                                            failedExports.push([key.rawKey.toString("binary"), e]);
                                        }
                                    })
                                );
                                if (failedExports.length > 0) {
                                    console.error("Failed to export some structures:", failedExports);
                                    void dialog
                                        .showMessageBox(getCurrentWindow(), {
                                            type: "error",
                                            title: "Failed to Export Some Structures",
                                            message: `Failed to export ${failedExports.length} structure(s).`,
                                            buttons: ["OK", "Details"],
                                            noLink: true,
                                            cancelId: 0,
                                            defaultId: 0,
                                        })
                                        .then((result: Electron.MessageBoxReturnValue): void => {
                                            if (result.response === 1) {
                                                dialog.showErrorBox(
                                                    "Failed to Export Some Structures",
                                                    failedExports.map((f) => `${f[0]}\n\n${f[1]}`).join("\n\n")
                                                );
                                            }
                                        });
                                } else {
                                    console.log("Successfully exported all structures.");
                                }
                            }}
                        >
                            <img
                                src="resource://images/ui/glyphs/download_glyph.png"
                                class="invert_on_light_theme"
                                style={{ width: "16px", imageRendering: "pixelated", margin: "-3.5px 5px -3.5px 0" }}
                                aria-hidden="true"
                            />
                            Export Structures
                        </button>
                    </div>
                    <div class="widget-overlay tabbed-selector">
                        <button
                            type="button"
                            title="Transfer Structures to Open Tab"
                            onClick={async (): Promise<void> => {
                                // IDEA: Add a way to specify the output format (as in v1, v2, v2.1 (uncompressed), or v2.1 (zlib-compressed)).
                                const result: ShowSelectOpenTabDialogResult = await showSelectOpenTabDialog({
                                    excludedTabs: [{ windowID: getCurrentWindow().id, tabID: tab.id }],
                                    message: "Select a tab to transfer structures to.",
                                    tabTargetTypeFilter: ["world", "leveldb"],
                                });
                                if (result.canceled) return;
                                // TODO: Add an option to toggle this.
                                const filterExportsBySearchQuery: boolean = true;
                                // TODO: Add an option to toggle this.
                                const refreshBeforeExporting: boolean = false;
                                if (refreshBeforeExporting) {
                                    await tab.refreshCachedDBKeys();
                                    keys = await Promise.all(
                                        rawKeys.map(
                                            async (key: Buffer): Promise<KeyData> => ({
                                                rawKey: key,
                                                displayKey: getKeyDisplayName(key),
                                                data: (await NBT.parse((await tab.db!.get(key))!)) as KeyData["data"],
                                            })
                                        )
                                    );
                                }
                                const structureKeys: KeyData[] =
                                    filterExportsBySearchQuery && Object.keys(query).length > 1 ?
                                        tab
                                            .dbSearch!.search(query)
                                            .toArray()
                                            .map((key): KeyData => key.originalObject.data)
                                    :   keys;
                                console.log(`Transferring ${structureKeys.length} structure(s) to tab ${result.tabID} in window ${result.window.id}.`);
                                // TODO: Make this handle non-Error instance errors properly (maybe with a type of {error: unknown}[]).
                                const errors: Error[] = (
                                    await Promise.all(
                                        structureKeys.map(async (key: KeyData): Promise<Error | undefined> => {
                                            const data: readonly [key: Buffer, data: Buffer | null] = [key.rawKey, await tab.db!.get(key.rawKey)] as const;
                                            if (data[1] === null) return new ReferenceError(`Entry not found: ${key.displayKey}`);
                                            await result.window.webContents.executeJavaScript(
                                                `{/* This is to make sure the contents are different so that it works each time. */"${Date.now()}_${Math.floor(
                                                    Math.random() * 1000000
                                                )}"; const tab = tabManager.openTabs.find((tab) => tab.id === ${
                                                    result.tabID
                                                }n); if (tab) {const db = tab.db; if (db) {const [{data: key}, {data}] = ${JSON.stringify(
                                                    data
                                                )}; const keyBuffer = Buffer.from(key); db.put(keyBuffer, Buffer.from(data)).then((success)=>{if(!success) console.error("Failed to transfer structure:", keyBuffer); else if (!tab.cachedDBKeys.StructureTemplate.some(targetKey=> targetKey.equals(keyBuffer))) {tab.cachedDBKeys.StructureTemplate.push(keyBuffer); tab.setLevelDBIsModified();}});}} else console.error("Unable to find tab with ID:", ${
                                                    result.tabID
                                                }n);}`
                                            );
                                        })
                                    )
                                ).filter((error: Error | undefined): error is Error => error instanceof Error);
                                if (errors.length > 0) {
                                    console.error(errors.map((error: Error): string => stringifyError(error)));
                                    dialog.showErrorBox("Failed to Transfer Some Structures", errors.map(String).join("\n\n"));
                                }
                            }}
                        >
                            <img
                                src="resource://images/ui/glyphs/export.png"
                                class="invert_on_light_theme"
                                style={{ width: "16px", imageRendering: "pixelated", margin: "-3.5px 5px -3.5px 0" }}
                                aria-hidden="true"
                            />
                            Transfer Structures to Open Tab
                        </button>
                    </div>
                </EditorWidgetOverlayBar>
                <div class="search-controls-container" ref={searchRefs.searchAreaContainer}>
                    <input
                        type="search"
                        class="search-text-input"
                        placeholder="Search..."
                        autocomplete="off"
                        autocorrect="off"
                        autocapitalize="off"
                        spellcheck={false}
                        onKeyDown={(event: JSX.TargetedKeyboardEvent<HTMLInputElement>): void => {
                            if (!searchRefs.searchButton.current) return;
                            if (event.key === "Enter" && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey) {
                                event.preventDefault();
                                searchRefs.searchButton.current.click();
                            }
                        }}
                        ref={searchRefs.searchTextBox}
                    />
                    <button
                        type="button"
                        class="search-button piximg invert_on_light_theme"
                        title="Search"
                        onClick={(): void => {
                            try {
                                if (!searchRefs.searchTextBox.current) return;
                                delete query.contentTypes;
                                delete query.displayKeyContents;
                                delete query.excludeContentTypes;
                                delete query.nbtTags;
                                delete query.rawKeyContents;
                                delete query.rawValueContents;
                                delete query.contentsStringContents;
                                delete query.customDataFields;
                                const keywordPrefixOperators = [
                                    // anyOf
                                    "|",
                                    // oneOf
                                    "^",
                                    // allOf
                                    "&",
                                    // noneOf
                                    "-",
                                ] as const;
                                const keywords = ["dbkey", "structureid", "nbt", "contents"] as const;
                                function getKeywordedOperators<T extends string, O extends string = "" | (typeof keywordPrefixOperators)[number]>(
                                    keywords: readonly T[],
                                    operators: readonly O[] = ["", ...keywordPrefixOperators] as O[]
                                ): `${O}${T}`[] {
                                    return keywords.flatMap((key: T): `${O}${T}`[] => operators.map((op: O): `${O}${T}` => `${op}${key}` as const));
                                }
                                const keywordedOperators = getKeywordedOperators(keywords);
                                const searchString = SearchString.parse(searchRefs.searchTextBox.current.value);
                                const conditionArray = searchString.getConditionArray();
                                const queryData: Partial<Record<LooseAutocomplete<(typeof keywordedOperators)[number]>, string[]>> = {};
                                for (const condition of conditionArray) {
                                    const key = `${condition.negated ? "-" : ""}${condition.keyword}`;
                                    queryData[key] ??= [];
                                    queryData[key].push(condition.value);
                                }
                                const textQueryData = searchString.getTextSegments();
                                console.debug("Search query:", searchString, queryData, textQueryData);
                                if (lastHideErrorPopupFunction) lastHideErrorPopupFunction();
                                function showError(options: { message: string }): void {
                                    if (!searchRefs.searchTextBox.current || !searchRefs.searchTextBoxErrorPopup.current) return;
                                    setTimeout((): void => {
                                        if (!searchRefs.searchTextBox.current || !searchRefs.searchTextBoxErrorPopup.current) return;
                                        searchRefs.searchTextBoxErrorPopup.current.textContent = options.message;
                                        searchRefs.searchTextBoxErrorPopup.current.style.left = `${searchRefs.searchTextBox.current.offsetLeft}px`;
                                        searchRefs.searchTextBoxErrorPopup.current.style.top = `${
                                            searchRefs.searchTextBox.current.offsetTop + searchRefs.searchTextBox.current.offsetHeight
                                        }px`;
                                        searchRefs.searchTextBoxErrorPopup.current.style.display = "block";
                                        function hideErrorPopup(): void {
                                            searchRefs.searchTextBoxErrorPopup.current!.style.display = "none";
                                            window.removeEventListener("keydown", hideErrorPopup);
                                            window.removeEventListener("mousedown", hideErrorPopup);
                                            if (lastHideErrorPopupFunction === hideErrorPopup) lastHideErrorPopupFunction = undefined;
                                        }
                                        window.addEventListener("keydown", hideErrorPopup);
                                        window.addEventListener("mousedown", hideErrorPopup);
                                    });
                                }
                                for (const key in queryData) {
                                    if (!Object.hasOwn(queryData, key)) continue;
                                    if ([...getKeywordedOperators(["dbkey", "structureid", "nbt", "contents"])].includes(key as never)) continue;
                                    if (
                                        !keywordPrefixOperators.includes(key.slice(0, 1) as never) &&
                                        keywords.includes(key.slice(1) as never) &&
                                        /^[^a-z0-9]$/i.test(key.slice(0, 1))
                                    ) {
                                        showError({ message: `Unknown operator: ${key.slice(0, 1)}` });
                                    } else if (!keywordedOperators.includes(key as never)) {
                                        showError({
                                            message: `Unknown filter: ${keywordPrefixOperators.includes(key.slice(0, 1) as never) ? key.slice(1) : key}`,
                                        });
                                    } else {
                                        showError({ message: `Operator ${key.slice(0, 1)} is not supported for filter: ${key.slice(1)}` });
                                    }
                                    return;
                                }
                                if (getKeywordedOperators(["nbt"]).some((key: string): boolean => key in queryData)) {
                                    function parseNBTQueries(queries: string[]): TabManagerTab_LevelDBSearchQuery_NBTTags_TagQuery[] {
                                        return queries
                                            .map((v: string): TabManagerTab_LevelDBSearchQuery_NBTTags_TagQuery | undefined => {
                                                let data: TabManagerTab_LevelDBSearchQuery_NBTTags_TagQuery | undefined;
                                                try {
                                                    const val: unknown = JSON.parse(v);
                                                    if (typeof val !== "object") {
                                                        // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
                                                        switch (typeof val) {
                                                            // case "string":
                                                            //     if ()
                                                            default:
                                                                throw new SyntaxError(`Expected a JSON object for NBT query, but got ${typeof val} instead.`);
                                                        }
                                                    } else {
                                                        if (val === null) throw new SyntaxError("Expected a JSON object for NBT query, but got null instead.");
                                                        if (
                                                            [
                                                                "path",
                                                                "caseSensitivePath",
                                                                "key",
                                                                "caseSensitiveKey",
                                                                "tagType",
                                                                "value",
                                                                "caseSensitiveValue",
                                                            ].some((key: string): boolean => key in val)
                                                        ) {
                                                            data = val;
                                                        } else {
                                                            throw new SyntaxError("Missing known fields for NBT query.");
                                                        }
                                                    }
                                                } catch (e) {
                                                    if (v.split("=").length === 2) {
                                                        let [key, value] = v.split("=");
                                                        let tagType: NBT.TagType | undefined;
                                                        if (key?.includes(":")) {
                                                            let preKey: string;
                                                            [preKey, key] = key.split(":") as [preKey: string, key: string, ...string[]];
                                                            if (preKey !== "*") {
                                                                if (preKey in NBT.TagType) {
                                                                    tagType = preKey.toLowerCase() as NBT.TagType;
                                                                }
                                                            }
                                                        }
                                                        const path: string[] | undefined = key?.split("/");
                                                        data = {};
                                                        data.key = key;
                                                        data.value = value;
                                                        data.path = path;
                                                        data.tagType = tagType;
                                                    } else {
                                                        // TODO: The actual error should be displayed in the error message. #54
                                                        reportError(e); // TEMP: Remove this once the actual error is included in the error message.
                                                        showError({ message: `Invalid NBT query: ${v}` });
                                                        throw new Error("Error to return but already handled.", { cause: e });
                                                    }
                                                }
                                                return data;
                                            })
                                            .filter(
                                                (
                                                    v: TabManagerTab_LevelDBSearchQuery_NBTTags_TagQuery | undefined
                                                ): v is TabManagerTab_LevelDBSearchQuery_NBTTags_TagQuery => v !== undefined
                                            );
                                    }
                                    query.nbtTags = {};
                                    if (["-typeid", "-nbt", "-uuid", "-name"].some((key: string): boolean => key in queryData)) {
                                        query.nbtTags.noneOf = [];
                                        if (queryData["-nbt"]) query.nbtTags.noneOf.push(...parseNBTQueries(queryData["-nbt"]));
                                    }
                                    if (keywords.some((v: string): boolean => v in queryData)) {
                                        query.nbtTags.anyOf = [];
                                        if (queryData.nbt) query.nbtTags.anyOf.push(...parseNBTQueries(queryData.nbt));
                                    }
                                    if (getKeywordedOperators(keywords, ["^"]).some((v: string): boolean => v in queryData)) {
                                        query.nbtTags.oneOf = [];
                                        if (queryData["^nbt"]) query.nbtTags.oneOf.push(...parseNBTQueries(queryData["^nbt"]));
                                    }
                                    if (getKeywordedOperators(keywords, ["&"]).some((v: string): boolean => v in queryData)) {
                                        query.nbtTags.allOf = [];
                                        if (queryData["&nbt"]) query.nbtTags.allOf.push(...parseNBTQueries(queryData["&nbt"]));
                                    }
                                }
                                if (queryData["-dbkey"] !== undefined) {
                                    query.displayKeyContents ??= {};
                                    query.displayKeyContents.noneOf ??= [];
                                    query.displayKeyContents.noneOf.push(...queryData["-dbkey"]);
                                }
                                if (queryData["|dbkey"] !== undefined) {
                                    query.displayKeyContents ??= {};
                                    query.displayKeyContents.anyOf ??= [];
                                    query.displayKeyContents.anyOf.push(...queryData["|dbkey"]);
                                }
                                if (queryData.dbkey !== undefined) {
                                    query.displayKeyContents ??= {};
                                    query.displayKeyContents.anyOf ??= [];
                                    query.displayKeyContents.anyOf.push(...queryData.dbkey);
                                }
                                if (queryData["&dbkey"] !== undefined) {
                                    query.displayKeyContents ??= {};
                                    query.displayKeyContents.allOf ??= [];
                                    query.displayKeyContents.allOf.push(...queryData["&dbkey"]);
                                }
                                if (queryData["^dbkey"] !== undefined) {
                                    query.displayKeyContents ??= {};
                                    query.displayKeyContents.oneOf ??= [];
                                    query.displayKeyContents.oneOf.push(...queryData["^dbkey"]);
                                }
                                if (queryData["-structureid"] !== undefined) {
                                    query.customDataFields ??= {};
                                    query.customDataFields.structureid ??= {};
                                    query.customDataFields.structureid.noneOf ??= [];
                                    query.customDataFields.structureid.noneOf.push(...queryData["-structureid"]);
                                }
                                if (queryData["|structureid"] !== undefined) {
                                    query.customDataFields ??= {};
                                    query.customDataFields.structureid ??= {};
                                    query.customDataFields.structureid.anyOf ??= [];
                                    query.customDataFields.structureid.anyOf.push(...queryData["|structureid"]);
                                }
                                if (queryData.structureid !== undefined) {
                                    query.customDataFields ??= {};
                                    query.customDataFields.structureid ??= {};
                                    query.customDataFields.structureid.anyOf ??= [];
                                    query.customDataFields.structureid.anyOf.push(...queryData.structureid);
                                }
                                if (queryData["&structureid"] !== undefined) {
                                    query.customDataFields ??= {};
                                    query.customDataFields.structureid ??= {};
                                    query.customDataFields.structureid.allOf ??= [];
                                    query.customDataFields.structureid.allOf.push(...queryData["&structureid"]);
                                }
                                if (queryData["^structureid"] !== undefined) {
                                    query.customDataFields ??= {};
                                    query.customDataFields.structureid ??= {};
                                    query.customDataFields.structureid.oneOf ??= [];
                                    query.customDataFields.structureid.oneOf.push(...queryData["^structureid"]);
                                }
                                if (queryData["-contents"] !== undefined) {
                                    query.customDataFields ??= {};
                                    query.customDataFields.contents ??= {};
                                    query.customDataFields.contents.noneOf ??= [];
                                    query.customDataFields.contents.noneOf.push(...queryData["-contents"]);
                                }
                                if (queryData["|contents"] !== undefined) {
                                    query.customDataFields ??= {};
                                    query.customDataFields.contents ??= {};
                                    query.customDataFields.contents.anyOf ??= [];
                                    query.customDataFields.contents.anyOf.push(...queryData["|contents"]);
                                }
                                if (queryData.contents !== undefined) {
                                    query.customDataFields ??= {};
                                    query.customDataFields.contents ??= {};
                                    query.customDataFields.contents.anyOf ??= [];
                                    query.customDataFields.contents.anyOf.push(...queryData.contents);
                                }
                                if (queryData["&contents"] !== undefined) {
                                    query.customDataFields ??= {};
                                    query.customDataFields.contents ??= {};
                                    query.customDataFields.contents.allOf ??= [];
                                    query.customDataFields.contents.allOf.push(...queryData["&contents"]);
                                }
                                if (queryData["^contents"] !== undefined) {
                                    query.customDataFields ??= {};
                                    query.customDataFields.contents ??= {};
                                    query.customDataFields.contents.oneOf ??= [];
                                    query.customDataFields.contents.oneOf.push(...queryData["^contents"]);
                                }
                                if (textQueryData.length > 0) {
                                    query.contentsStringContents ??= {};
                                    for (const textQuery of textQueryData) {
                                        if (textQuery.negated) {
                                            query.contentsStringContents.noneOf = [];
                                            query.contentsStringContents.noneOf.push(textQuery.text);
                                        } else if (textQuery.text.startsWith("^")) {
                                            query.contentsStringContents.oneOf ??= [];
                                            query.contentsStringContents.oneOf.push(textQuery.text.slice(1));
                                        } else if (textQuery.text.startsWith("&")) {
                                            query.contentsStringContents.allOf ??= [];
                                            query.contentsStringContents.allOf.push(textQuery.text.slice(1));
                                        } else if (textQuery.text.startsWith("|")) {
                                            query.contentsStringContents.anyOf ??= [];
                                            query.contentsStringContents.anyOf.push(textQuery.text.slice(1));
                                        } else {
                                            query.contentsStringContents.anyOf ??= [];
                                            query.contentsStringContents.anyOf.push(textQuery.text);
                                        }
                                    }
                                }
                                if (searchRefs.searchTextBox.current) searchRefs.searchTextBox.current.blur();
                                if (tablesContainerRef.current) {
                                    render(null, tablesContainerRef.current);
                                    render(<LoadingScreenContents messageContainerRef={loadingScreenMessageContainerRef} />, tablesContainerRef.current);
                                }
                                void updateTablesContents(true);
                            } catch (e) {
                                if (e instanceof Error && e.message === "Error to return but already handled.") return;
                                throw e;
                            }
                        }}
                        ref={searchRefs.searchButton}
                    >
                        <img aria-hidden="true" src="resource://images/ui/glyphs/magnifyingGlass.png" />
                    </button>
                    <button
                        type="button"
                        class="search-help-button piximg invert_on_light_theme"
                        title="Help"
                        onClick={(): void => {
                            const containerElement: HTMLDivElement = document.createElement("div");
                            containerElement.style.display = "contents";
                            function OverlaySearchSyntaxHelpMenu(): JSX.SpecificElement<"div"> {
                                const overlayElementRef: RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
                                return (
                                    <div class="search-syntax-help-page-overlay-container" ref={overlayElementRef}>
                                        <SearchSyntaxHelpMenu
                                            helpInfo={structuresTabSearchSyntax}
                                            onClose={(): void => {
                                                if (overlayElementRef.current) {
                                                    overlayElementRef.current.remove();
                                                }
                                            }}
                                        />
                                    </div>
                                );
                            }
                            render(<OverlaySearchSyntaxHelpMenu />, containerElement);
                            $("#page-overlay-container").append(containerElement);
                        }}
                        ref={searchRefs.helpButton}
                    >
                        <img aria-hidden="true" src="resource://images/ui/glyphs/question-mark.png" />
                    </button>
                    <div class="search-text-box-error-popup" ref={searchRefs.searchTextBoxErrorPopup}></div>
                </div>
                <div class="fill-available-when-contains-loading-screen" style="display: flex; flex-direction: column;" ref={tablesContainerRef}>
                    <TablesContents />
                </div>
            </>
        );
    }
    return <Contents />;
}

// eslint-disable-next-line @typescript-eslint/require-await -- TEMP
async function getStructuresTabContentsRows(data: {
    /**
     * The tab manager tab.
     */
    tab: TabManagerTab;
    /**
     * The full list of key data to display.
     */
    keys: KeyData[];
    /**
     * The mode of the tab.
     */
    mode: ConfigConstants.views.Structures.StructuresTabSectionMode;
    get updateTablesContents(): ((reloadData: boolean) => Promise<void>) | null; // TODO
}): Promise<JSX.Element[]> {
    // const columns = config
    switch (data.mode) {
        case "simple": {
            const columns = config.views.structures.modeSettings.simple.columns;
            return data.keys.map((key: KeyData): JSX.Element => {
                function onEntryMiddleClick(_event: TargetedMouseEvent<HTMLTableRowElement>): void {
                    data.tab.openTab(
                        {
                            contentType: "StructureTemplate",
                            icon: "auto",
                            name: key.displayKey,
                            parentTab: data.tab,
                            target: {
                                type: "LevelDBEntry",
                                key: key.rawKey,
                            },
                        },
                        false
                    );
                }
                try {
                    return (
                        <tr
                            data-key={key.rawKey}
                            onDblClick={(): void => {
                                data.tab.openTab({
                                    contentType: "StructureTemplate",
                                    icon: "auto",
                                    name: key.displayKey,
                                    parentTab: data.tab,
                                    target: {
                                        type: "LevelDBEntry",
                                        key: key.rawKey,
                                    },
                                });
                            }}
                            onClick={(event: TargetedMouseEvent<HTMLTableRowElement>): void => {
                                // Treat Alt+Click as a middle click.
                                if (!event.altKey) return;
                                onEntryMiddleClick(event);
                            }}
                            onAuxClick={(event: TargetedMouseEvent<HTMLTableRowElement>): void => {
                                if (event.button !== 1) return;
                                onEntryMiddleClick(event);
                            }}
                        >
                            {columns.map((column: (typeof columns)[number]): JSX.Element => {
                                switch (column) {
                                    case "DBKey":
                                        return <td>{key.displayKey}</td>;
                                    case "ID":
                                        return <td>{key.rawKey.subarray(18).toString("utf8")}</td>;
                                    case "Size":
                                        if (key.data === undefined) {
                                            return (
                                                <td>
                                                    <span style="color: yellow;">Loading...</span>
                                                </td>
                                            );
                                        }
                                        if (key.data === null) {
                                            if (key.dataMissingReason === "too_large") {
                                                return <TabContentsCell_NBTArraySizeLimitExceeded />;
                                            }
                                            return (
                                                <td>
                                                    <span style="color: red;">N/A</span>
                                                </td>
                                            );
                                        }
                                        return (
                                            <td>
                                                {key.data.parsed.value.size?.type === "list" && key.data.parsed.value.size.value.type === "int" ?
                                                    (key.data.parsed.value.size.value.value as number[]).join(", ")
                                                :   <span style="color: red;">null</span>}
                                            </td>
                                        );
                                    case "WorldOrigin":
                                        if (key.data === undefined) {
                                            return (
                                                <td>
                                                    <span style="color: yellow;">Loading...</span>
                                                </td>
                                            );
                                        }
                                        if (key.data === null) {
                                            if (key.dataMissingReason === "too_large") {
                                                return <TabContentsCell_NBTArraySizeLimitExceeded />;
                                            }
                                            return (
                                                <td>
                                                    <span style="color: red;">N/A</span>
                                                </td>
                                            );
                                        }
                                        return (
                                            <td>
                                                {key.data.parsed.value.size?.type === "list" && key.data.parsed.value.size.value.type === "int" ?
                                                    (key.data.parsed.value.size.value.value as number[]).join(", ")
                                                :   <span style="color: red;">null</span>}
                                            </td>
                                        );
                                    case "Entities":
                                        if (key.data === undefined) {
                                            return (
                                                <td>
                                                    <span style="color: yellow;">Loading...</span>
                                                </td>
                                            );
                                        }
                                        if (key.data === null) {
                                            if (key.dataMissingReason === "too_large") {
                                                return <TabContentsCell_NBTArraySizeLimitExceeded />;
                                            }
                                            return (
                                                <td>
                                                    <span style="color: red;">N/A</span>
                                                </td>
                                            );
                                        }
                                        return (
                                            <td>
                                                {(
                                                    key.data.parsed.value.structure?.value?.entities?.type === "list" &&
                                                    key.data.parsed.value.structure?.value?.entities?.value?.value
                                                ) ?
                                                    key.data.parsed.value.structure.value.entities.value.value.length
                                                :   <span style="color: red;">null</span>}
                                            </td>
                                        );
                                    case "BlockEntities":
                                        if (key.data === undefined) {
                                            return (
                                                <td>
                                                    <span style="color: yellow;">Loading...</span>
                                                </td>
                                            );
                                        }
                                        if (key.data === null) {
                                            if (key.dataMissingReason === "too_large") {
                                                return <TabContentsCell_NBTArraySizeLimitExceeded />;
                                            }
                                            return (
                                                <td>
                                                    <span style="color: red;">N/A</span>
                                                </td>
                                            );
                                        }
                                        return (
                                            <td>
                                                {(
                                                    key.data.parsed.value.structure?.value?.palette?.value?.default?.value?.block_position_data?.type ===
                                                    "compound"
                                                ) ?
                                                    Object.keys(key.data.parsed.value.structure.value.palette.value.default.value.block_position_data.value)
                                                        .length
                                                :   <span style="color: red;">null</span>}
                                            </td>
                                        );
                                    default:
                                        return (
                                            <td>
                                                <span style="color: red;">ERROR: MISSING COLUMN HANDLER</span>
                                            </td>
                                        );
                                }
                            })}
                        </tr>
                    );
                } catch (e) {
                    console.error(e);
                    return (
                        <tr
                            data-key={key.rawKey}
                            onDblClick={(): void => {
                                data.tab.openTab({
                                    contentType: "StructureTemplate",
                                    icon: "auto",
                                    name: key.displayKey,
                                    parentTab: data.tab,
                                    target: {
                                        type: "LevelDBEntry",
                                        key: key.rawKey,
                                    },
                                });
                            }}
                            onClick={(event: TargetedMouseEvent<HTMLTableRowElement>): void => {
                                // Treat Alt+Click as a middle click.
                                if (!event.altKey) return;
                                onEntryMiddleClick(event);
                            }}
                            onAuxClick={(event: TargetedMouseEvent<HTMLTableRowElement>): void => {
                                if (event.button !== 1) return;
                                onEntryMiddleClick(event);
                            }}
                        >
                            <td style={{ color: "red" }}>{e as any}</td>
                        </tr>
                    );
                }
            });
        }
        // TODO: Maybe add an error message here?
        // no default
    }
}
