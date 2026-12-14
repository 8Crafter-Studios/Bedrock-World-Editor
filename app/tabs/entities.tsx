// TODO: Add support for older worlds that use Entity instead of ActorPrefix.
// TODO: Add an option to switch the dimension of entities.
import type { JSX, RefObject, TargetedMouseEvent } from "preact";
import _React, { render, useEffect, useLayoutEffect, useRef, useState } from "preact/compat";
import {
    dimensions,
    dimensionVectorDimensionToIdSync,
    dimensionVectorDimensionToInt,
    entryContentTypeToFormatMap,
    getChunkKeyIndices,
    getInt32Val,
    getKeyDisplayName,
    prettyPrintSNBT,
    prismarineToSNBT,
    toLong,
    type Dimension,
    type EntryContentTypeFormatData,
    type NBTSchemas,
} from "mcbe-leveldb";
import NBT from "prismarine-nbt";
import { createObservable, stringifyError, toFixed2, type Observable } from "../../src/utils/miscUtils";
// import { ControlledMenu, MenuItem } from "@szhsin/react-menu";
import { LoadingScreenContents } from "../app";
import SearchString from "search-string";
import { PageNavigation } from "../components/PageNavigation";
import type { SearchSyntaxHelpInfo } from "../components/SearchSyntaxHelpMenu";
import SearchSyntaxHelpMenu from "../components/SearchSyntaxHelpMenu";
import { viewFilesTabSearchSyntax } from "./viewFiles";
import Notice from "../components/Notice";
import { ControlledMenu, MenuItem, SubMenu, type ClickEvent as ContextMenu_ClickEvent } from "@szhsin/react-menu";
import { clipboard, dialog } from "@electron/remote";
import UnderConstruction from "../components/UnderConstruction";

// TODO (Important): Add the updated error screens and checks (and LevelDB open failure/corruption check) that tabs like the Players tab have.
// TODO: Add support for tabs without a LevelDB (for versions prior to Pocket Edition Alpha v0.9.0).
// TODO: Add under construction screen for when there are Entities LevelDB keys but not ActorPrefix LevelDB keys, to show that it will support those in the future but doesn't yet.

/**
 * Props for the {@link EntitiesTab} component.
 */
export interface EntitiesTabProps {
    tab: TabManagerTab;
}

const entitiesTabSearchSyntax: SearchSyntaxHelpInfo = {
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
        typeid: {
            description: "Searches for entities by the namespaced ID (the one displayed in the Type ID column).",
            extendedDescription: (
                <>
                    <p>Searches for entities by the namespaced ID (the one displayed in the Type ID column).</p>
                    <p>
                        If no namespace is provided, <code>minecraft:</code> will be assumed.
                    </p>
                    <p>
                        Supported prefix operators:
                        <ul>
                            <li>"|" - Any Of</li>
                            <li>"-" - None Of</li>
                            <li>"^" - One Of</li>
                            <li>"&" - All Of</li>
                        </ul>
                    </p>
                </>
            ),
            examples: [
                <p>
                    <code>typeid:minecraft:sheep</code> - Searches for entities with a namespaced ID of <code>minecraft:sheep</code>.
                </p>,
                <p>
                    <code>|typeid:minecraft:sheep</code> - Searches for entities with a namespaced ID of <code>minecraft:sheep</code>.
                </p>,
                <p>
                    <code>typeid:minecraft:sheep typeid:item</code> - Searches for entities with a namespaced ID of <code>minecraft:sheep</code> or{" "}
                    <code>minecraft:item</code>.
                </p>,
                <p>
                    <code>-typeid:sheep -typeid:minecraft:item</code> - Searches for entities that do not have a namespaced ID of <code>minecraft:sheep</code>{" "}
                    or <code>minecraft:item</code>.
                </p>,
            ],
        },
        uuid: {
            description: "Searches for entities by their UUID (the one displayed in the UUID column).",
            extendedDescription: (
                <>
                    <p>Searches for entities by their UUID (the one displayed in the UUID column).</p>
                    <p>
                        Supported prefix operators:
                        <ul>
                            <li>"|" - Any Of</li>
                            <li>"-" - None Of</li>
                            <li>"^" - One Of</li>
                            <li>"&" - All Of</li>
                        </ul>
                    </p>
                </>
            ),
            examples: [
                <p>
                    <code>typeid:-42949666731</code> - Searches for entities with a UUID <code>-42949666731</code>.
                </p>,
                <p>
                    <code>|typeid:-180388626396</code> - Searches for entities with a UUID <code>-180388626396</code>.
                </p>,
                <p>
                    <code>typeid:-42949666731 typeid:-180388626396</code> - Searches for entities with a UUID <code>-42949666731</code> or{" "}
                    <code>-180388626396</code>.
                </p>,
                <p>
                    <code>-typeid:-42949666731 -typeid:-180388626396</code> - Searches for entities that do not have a UUID <code>-42949666731</code> or{" "}
                    <code>-180388626396</code>.
                </p>,
            ],
        },
        name: {
            description: "Searches for entities by their name tag (the one displayed in the Name column).",
            extendedDescription: (
                <>
                    <p>Searches for entities by their name tag (the one displayed in the Name column).</p>
                    <p>
                        Supported prefix operators:
                        <ul>
                            <li>"|" - Any Of</li>
                            <li>"-" - None Of</li>
                            <li>"^" - One Of</li>
                            <li>"&" - All Of</li>
                        </ul>
                    </p>
                </>
            ),
            examples: [
                <p>
                    <code>name:Jeff</code> - Searches for entities with a name tag of "Jeff".
                </p>,
                <p>
                    <code>|name:Joey</code> - Searches for entities with a name tag of "Joey".
                </p>,
                <p>
                    <code>name:Maria name:Joey</code> - Searches for entities with a name tag of "Maria" or "Joey".
                </p>,
                <p>
                    <code>-name:Doggo -name:Fluffy</code> - Searches for entities that do not have a name tag of "Doggo" or "Fluffy".
                </p>,
            ],
        },
        contents: {
            description: "Searches the LevelDB entry value as SNBT.",
        },
        nbt: viewFilesTabSearchSyntax.filters.nbt!,
    },
};

/**
 * The entities tab.
 *
 * This tab is used to manage entities in the world.
 *
 * @param props The props for the component.
 * @returns The JSX element.
 */
export default function EntitiesTab(props: EntitiesTabProps): JSX.SpecificElement<"div"> {
    if (!props.tab.db) {
        return (
            <UnderConstruction
                subtitle="Support for worlds without a LevelDB not implemented for this tab yet."
                detail="This tab does not currently support worlds without a LevelDB, but it will in a future update."
            />
        );
    }
    const containerRef: RefObject<HTMLTableElement> = useRef<HTMLTableElement>(null);
    const loadingScreenMessageContainerRef: RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
    const abortController: AbortController = new AbortController();
    useEffect((): (() => void) => {
        return (): void => {
            abortController.abort(new DOMException("Tab switched.", "AbortError"));
            if (containerRef.current) render(null, containerRef.current);
        };
    });
    useLayoutEffect((): void => {
        if (loadingScreenMessageContainerRef.current && modifiedLoadingScreenMessage !== undefined) {
            loadingScreenMessageContainerRef.current.textContent = modifiedLoadingScreenMessage;
        }
    });
    let modifiedLoadingScreenMessage: string | undefined;
    getEntitiesTabContents(props.tab, abortController.signal, (message: string): void => {
        if (loadingScreenMessageContainerRef.current) loadingScreenMessageContainerRef.current.textContent = message;
        else modifiedLoadingScreenMessage = message;
    }).then(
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
    data?: { parsed: NBT.NBT; type: NBT.NBTFormat; metadata: NBT.Metadata } | null | undefined;
}

enum UpdateTablesContentsMode {
    None = 0,
    ReloadTablesContents = 1,
    ReloadKeysAndTablesContents = 2,
    ReloadAll = 3,
}

async function getEntitiesTabContents(tab: TabManagerTab, signal: AbortSignal, updateInitialLoadingScreen: (message: string) => void): Promise<JSX.Element> {
    if (!tab.db) return <div>The entities sub-tab is not supported for this tab, there is no associated LevelDB.</div>;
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
    const rawKeys: Buffer[] = tab.cachedDBKeys!.ActorPrefix;
    const asyncMode: boolean =
        "__FORCE_ASYNC_KEY_MODE__" in window ? !!window.__FORCE_ASYNC_KEY_MODE__
        : config.useAsyncModeInEntryViews === "auto" ?
            rawKeys.length >= config.asyncModeEntryThreshold ||
            Object.values(tab.cachedDBKeys!).reduce((a: number, b: Buffer[]): number => a + b.length, 0) >= config.asyncModeTotalKeyCountThreshold
        :   config.useAsyncModeInEntryViews;
    let keys: KeyData[] = [];
    async function reloadKeys(): Promise<void> {
        keys = await Promise.all(
            rawKeys.map(
                async (key: Buffer): Promise<KeyData> => ({
                    rawKey: key,
                    displayKey: getKeyDisplayName(key),
                    data: asyncMode ? undefined : await NBT.parse((await tab.db!.get(key))!).catch((): null => null),
                })
            )
        );
    }
    updateInitialLoadingScreen(`${asyncMode ? "Preparing" : "Reading and preparing"} entry data...`);
    await reloadKeys();
    // FIXME: Add support for MC China dev dimensions.
    // FIXME: Add LevelDB open failure handling to this tab, like how the Players tab has it.
    updateInitialLoadingScreen("Reading DimensionNameIdTable...");
    const dimensionNameIdTable: (NBTSchemas.NBTSchemaTypes.DimensionNameIdTable & Pick<NBT.NBT, "name">) | undefined =
        !(/* hasLevelDBOpenFailure || */ /* TEMP: Uncomment this when handling for LevelDB open failures is added. */ tab.corruptedDBError) ?
            await tab.db
                ?.get("DimensionNameIdTable")
                .then((data: Buffer | null): Promise<NBTSchemas.NBTSchemaTypes.DimensionNameIdTable & Pick<NBT.NBT, "name">> | undefined =>
                    data ?
                        NBT.parse(data).then(
                            (data: {
                                parsed: NBT.NBT;
                                type: NBT.NBTFormat;
                                metadata: NBT.Metadata;
                            }): NBTSchemas.NBTSchemaTypes.DimensionNameIdTable & Pick<NBT.NBT, "name"> =>
                                data.parsed as NBTSchemas.NBTSchemaTypes.DimensionNameIdTable & Pick<NBT.NBT, "name">
                        )
                    :   undefined
                )
                .catch((e: unknown): undefined => (console.error(e), undefined))
        :   undefined;
    updateInitialLoadingScreen("Loading...");
    const formatter = new Intl.NumberFormat();
    const entityDimensionMappings: Record<Dimension, bigint[]> | undefined =
        (tab.cachedDBKeys?.Digest.length ?? 0) >= config.noLookupEntityDimensionDigestKeyThreshold ?
            undefined
        :   (updateInitialLoadingScreen("Reading dimensions of entities from digest..."),
            await getEntityDimensionMappings(tab, dimensionNameIdTable, signal, (current: number, total: number): void => {
                updateInitialLoadingScreen(`Reading dimensions of entities from digest: ${formatter.format(current)}/${formatter.format(total)}...`);
            }));
    updateInitialLoadingScreen("Loading...");
    let targetKeys: KeyData[] = keys;
    // globalThis.a = keys;
    let mode: ConfigConstants.views.Entities.EntitiesTabMode = config.views.entities.mode;
    let currentUpdateTablesContentsFunction: ((updateMode: UpdateTablesContentsMode) => Promise<void>) | null = null;
    let emptyTablesContents: JSX.Element[][] =
        asyncMode ?
            [[]]
        :   (updateInitialLoadingScreen("Loading entry data..."),
            await Promise.all(
                ConfigConstants.views.Entities.entitiesTabModeToSectionIDs[mode].map(
                    async (sectionID: (typeof ConfigConstants.views.Entities.entitiesTabModeToSectionIDs)[typeof mode][number]): Promise<JSX.Element[]> =>
                        await getEntitiesTabContentsRows({
                            tab,
                            keys,
                            // eslint-disable-next-line @typescript-eslint/restrict-template-expressions -- There is only one section atm, if another section is ever added, remove this disable comment.
                            mode: sectionID === null ? mode : `${mode}_${sectionID}`,
                            entityDimensionMappings,
                            dimensionNameIdTable,
                            get updateTablesContents(): ((updateMode: UpdateTablesContentsMode) => Promise<void>) | null {
                                return currentUpdateTablesContentsFunction;
                            },
                        })
                )
            ));
    updateInitialLoadingScreen("Loading...");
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
            const sectionID: (typeof ConfigConstants.views.Entities.entitiesTabModeToSectionIDs)[typeof mode][number] =
                ConfigConstants.views.Entities.entitiesTabModeToSectionIDs[mode][sectionIndex]!;
            return await getEntitiesTabContentsRows({
                tab,
                keys: await Promise.all(
                    targetKeys.slice(start, end).map(
                        async (key: KeyData): Promise<KeyData> => ({
                            ...key,
                            data: await NBT.parse((await tab.db!.get(key.rawKey))!).catch((): null => null),
                        })
                    )
                ),
                // eslint-disable-next-line @typescript-eslint/restrict-template-expressions -- There is only one section atm, if another section is ever added, remove this disable comment.
                mode: sectionID === null ? mode : `${mode}_${sectionID}`,
                entityDimensionMappings,
                dimensionNameIdTable,
                get updateTablesContents(): ((updateMode: UpdateTablesContentsMode) => Promise<void>) | null {
                    return currentUpdateTablesContentsFunction;
                },
            });
        }
        async function _loadTablesContentsInRange(sectionIndex: number, start: number, end: number): Promise<void> {
            if (!asyncMode) return;
            // const sectionID: (typeof ConfigConstants.views.Entities.entitiesTabModeToSectionIDs)[typeof mode][number] =
            //     ConfigConstants.views.Entities.entitiesTabModeToSectionIDs[mode][sectionIndex]!;
            tablesContents = [...tablesContents];
            tablesContents[sectionIndex] = [...emptyTablesContents[sectionIndex]!];
            tablesContents[sectionIndex].splice(start, end - start, ...(await getTablesContentsInRange(sectionIndex, start, end)));
        }
        function getSectionEntryCounts(): number[] {
            return ConfigConstants.views.Entities.entitiesTabModeToSectionIDs[mode].map(
                (sectionID: (typeof ConfigConstants.views.Entities.entitiesTabModeToSectionIDs)[typeof mode][number]): number => {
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
                    ConfigConstants.views.Entities.entitiesTabModeToSectionIDs[mode].map(
                        async (
                            _sectionID: (typeof ConfigConstants.views.Entities.entitiesTabModeToSectionIDs)[typeof mode][number],
                            index: number
                        ): Promise<JSX.Element[]> => await getTablesContentsInRange(index, 0, 20)
                    )
                ).then((tablesContents: JSX.Element[][]): void => {
                    localTablesContents.set(tablesContents);
                });
            }
            return (
                <>
                    {...ConfigConstants.views.Entities.entitiesTabModeToSectionIDs[mode].map(
                        (sectionID: (typeof ConfigConstants.views.Entities.entitiesTabModeToSectionIDs)[typeof mode][number], index: number): JSX.Element => {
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
                                const headerName = ConfigConstants.views.Entities.entitiesTabModeSectionHeaderNames[mode][index];
                                // eslint-disable-next-line @typescript-eslint/restrict-template-expressions -- There is only one section atm, if another section is ever added, remove this disable comment.
                                const sectionMode: ConfigConstants.views.Entities.EntitiesTabSectionMode = sectionID === null ? mode : `${mode}_${sectionID}`;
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
                                                        <th colSpan={ConfigConstants.views.Entities.entitiesTabModeToColumnIDs[sectionMode].length}>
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
                                                    {...config.views.entities.modeSettings[mode].columns.map(
                                                        (
                                                            columnID: (typeof ConfigConstants.views.Entities.entitiesTabModeToColumnIDs)[typeof sectionMode][number]
                                                        ): JSX.SpecificElement<"th"> => {
                                                            const displayName = ConfigConstants.views.Entities.columnIDToDisplayName[columnID];
                                                            return <th>{typeof displayName === "string" ? displayName : displayName.headerLabel}</th>;
                                                        }
                                                    )}
                                                </tr>
                                            </thead>
                                            <tbody ref={bodyRef}>
                                                {...asyncMode ? localTablesContents.get()[index]! : tablesContents[index]!.slice(0, 20)}
                                            </tbody>
                                            <tfoot>
                                                <tr class="table-footer-row-page-navigation">
                                                    <td colSpan={ConfigConstants.views.Entities.entitiesTabModeToColumnIDs[sectionMode].length}>
                                                        <PageNavigation
                                                            totalPages={Math.ceil(getSectionEntryCounts()[index]! / 20)}
                                                            onPageChange={async (page: number): Promise<void> => {
                                                                if (!bodyRef.current) return;
                                                                // await loadTablesContentsInRange(index, (page - 1) * 20, page * 20);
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
                    | (() => Promise<{ parsed: NBT.NBT; type: NBT.NBTFormat; metadata: NBT.Metadata }>);
                valueType:
                    | {
                          readonly type: "NBT";
                      }
                    | Extract<EntryContentTypeFormatData, { type: "custom"; resultType: "JSONNBT" }>;
                contentType: "ActorPrefix";
                data: KeyData;
                searchableContents: string[];
            }[];
        } = {
            searchTargets: keys.map(
                (key: KeyData) =>
                    ({
                        key: key.rawKey,
                        displayKey: key.displayKey,
                        value: asyncMode ? async (): Promise<NonNullable<KeyData["data"]>> => await NBT.parse((await tab.db!.get(key.rawKey))!) : key.data!,
                        valueType: entryContentTypeToFormatMap.ActorPrefix,
                        contentType: "ActorPrefix",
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
                            contents:
                                asyncMode ?
                                    async (): Promise<string> => {
                                        try {
                                            return prettyPrintSNBT(prismarineToSNBT((await NBT.parse((await tab.db!.get(key.rawKey))!)).parsed), { indent: 0 });
                                        } catch {
                                            return "";
                                        }
                                    }
                                :   ((): string => {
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
        async function updateTablesContents(updateMode: UpdateTablesContentsMode): Promise<void> {
            // IDEA: Add a way to preserve current page (and use it for when deleting LevelDB entries).
            // TODO: Add an error handler to this function.
            if (!tablesContainerRef.current) return;
            if (updateMode >= 3) {
                await tab.refreshCachedDBKeys();
            }
            if (updateMode >= 2) {
                await reloadKeys();
                // BUG: This does not refresh the query variables (maybe only refresh them is there are new keys, and otherwise just remove the removed keys).
            }
            if (updateMode >= 1) {
                mode = config.views.entities.mode;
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
                        ConfigConstants.views.Entities.entitiesTabModeToSectionIDs[mode].map(
                            async (
                                sectionID: (typeof ConfigConstants.views.Entities.entitiesTabModeToSectionIDs)[typeof mode][number]
                            ): Promise<JSX.Element[]> =>
                                await getEntitiesTabContentsRows({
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
                                    entityDimensionMappings,
                                    dimensionNameIdTable,
                                    get updateTablesContents(): ((updateMode: UpdateTablesContentsMode) => Promise<void>) | null {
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
                void updateTablesContents(UpdateTablesContentsMode.ReloadTablesContents);
            }
            function onSimpleModeColumnsChanged(): void {
                if (mode !== "simple") return;
                void updateTablesContents(UpdateTablesContentsMode.None);
            }
            config.on("settingChanged:views.entities.mode", onModeChanged);
            config.on("settingChanged:views.entities.modeSettings.simple.columns", onSimpleModeColumnsChanged);
            return (): void => {
                config.off("settingChanged:views.entities.mode", onModeChanged);
                config.off("settingChanged:views.entities.modeSettings.simple.columns", onSimpleModeColumnsChanged);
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
                                config.views.entities.mode = "simple";
                            }}
                        >
                            Simple
                        </button>
                    </div>
                </div> */}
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
                                const keywords = ["typeid", "nbt", "uuid", "name", "contents"] as const;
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
                                    if ([...getKeywordedOperators(["typeid", "nbt", "uuid", "name", "contents"])].includes(key as never)) continue;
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
                                if (getKeywordedOperators(["typeid", "nbt", "uuid", "name"]).some((key: string): boolean => key in queryData)) {
                                    function parseTypeIDQueries(queries: string[]): TabManagerTab_LevelDBSearchQuery_NBTTags_TagQuery[] {
                                        return queries.map((v: string): TabManagerTab_LevelDBSearchQuery_NBTTags_TagQuery => {
                                            return {
                                                path: ["identifier"],
                                                value: v.includes(":") ? v : `minecraft:${v}`,
                                                caseSensitivePath: true,
                                            };
                                        });
                                    }
                                    function parseNameQueries(queries: string[]): TabManagerTab_LevelDBSearchQuery_NBTTags_TagQuery[] {
                                        return queries.map((v: string): TabManagerTab_LevelDBSearchQuery_NBTTags_TagQuery => {
                                            return {
                                                path: ["CustomName"],
                                                value: v,
                                                caseSensitivePath: true,
                                            };
                                        });
                                    }
                                    function parseUUIDQueries(queries: string[]): TabManagerTab_LevelDBSearchQuery_NBTTags_TagQuery[] {
                                        return queries.map((v: string): TabManagerTab_LevelDBSearchQuery_NBTTags_TagQuery => {
                                            return {
                                                path: ["UniqueID"],
                                                value: v,
                                                caseSensitivePath: true,
                                            };
                                        });
                                    }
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
                                        if (queryData["-typeid"]) query.nbtTags.noneOf.push(...parseTypeIDQueries(queryData["-typeid"]));
                                        if (queryData["-name"]) query.nbtTags.noneOf.push(...parseNameQueries(queryData["-name"]));
                                        if (queryData["-uuid"]) query.nbtTags.noneOf.push(...parseUUIDQueries(queryData["-uuid"]));
                                        if (queryData["-nbt"]) query.nbtTags.noneOf.push(...parseNBTQueries(queryData["-nbt"]));
                                    }
                                    if (keywords.some((v: string): boolean => v in queryData)) {
                                        query.nbtTags.anyOf = [];
                                        if (queryData.typeid) query.nbtTags.anyOf.push(...parseTypeIDQueries(queryData.typeid));
                                        if (queryData.name) query.nbtTags.anyOf.push(...parseNameQueries(queryData.name));
                                        if (queryData.uuid) query.nbtTags.anyOf.push(...parseUUIDQueries(queryData.uuid));
                                        if (queryData.nbt) query.nbtTags.anyOf.push(...parseNBTQueries(queryData.nbt));
                                    }
                                    if (getKeywordedOperators(keywords, ["^"]).some((v: string): boolean => v in queryData)) {
                                        query.nbtTags.oneOf = [];
                                        if (queryData["^typeid"]) query.nbtTags.oneOf.push(...parseTypeIDQueries(queryData["^typeid"]));
                                        if (queryData["^name"]) query.nbtTags.oneOf.push(...parseNameQueries(queryData["^name"]));
                                        if (queryData["^uuid"]) query.nbtTags.oneOf.push(...parseUUIDQueries(queryData["^uuid"]));
                                        if (queryData["^nbt"]) query.nbtTags.oneOf.push(...parseNBTQueries(queryData["^nbt"]));
                                    }
                                    if (getKeywordedOperators(keywords, ["&"]).some((v: string): boolean => v in queryData)) {
                                        query.nbtTags.allOf = [];
                                        if (queryData["&typeid"]) query.nbtTags.allOf.push(...parseTypeIDQueries(queryData["&typeid"]));
                                        if (queryData["&name"]) query.nbtTags.allOf.push(...parseNameQueries(queryData["&name"]));
                                        if (queryData["&uuid"]) query.nbtTags.allOf.push(...parseUUIDQueries(queryData["&uuid"]));
                                        if (queryData["&nbt"]) query.nbtTags.allOf.push(...parseNBTQueries(queryData["&nbt"]));
                                    }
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
                                void updateTablesContents(UpdateTablesContentsMode.ReloadTablesContents);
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
                                            helpInfo={entitiesTabSearchSyntax}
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

// OPTIMIZE (Very Important): Maybe when in async mode have this use the entity's location to only need to check specific chunks in every dimension, and cache already discovered entity mappings. Also, make the number of digest keys able to trigger async mode too.
async function getEntityDimensionMappings(
    tab: TabManagerTab,
    dimensionNameIdTable?: NBTSchemas.NBTSchemaTypes.DimensionNameIdTable,
    signal?: AbortSignal,
    updateProgress?: (current: number, total: number) => void
): Promise<Record<LooseAutocomplete<Dimension>, bigint[]>> {
    // FIXME: Add support for MC China dev dimensions.
    if (!tab.db) throw new ReferenceError("tab.db is not defined.");
    if (!tab.cachedDBKeys) throw new ReferenceError("tab.cachedDBKeys is not defined.");
    const entityDimensionMappings: Record<LooseAutocomplete<Dimension> | number, bigint[]> = {
        overworld: [],
        nether: [],
        the_end: [],
    };
    const idToDimensionNameMapping: Record<number, string> | null =
        dimensionNameIdTable ?
            Object.fromEntries(
                Object.entries(dimensionNameIdTable.value.entries.value).map(([namespacedId, { value: numericId }]) => [numericId, namespacedId])
            )
        :   null;
    const totalDigestEntries: number = tab.cachedDBKeys.Digest.length;
    updateProgress?.(0, totalDigestEntries);
    let i: number = 0;
    let t: number = Date.now();
    for (const digest of tab.cachedDBKeys.Digest) {
        try {
            let dimension: LooseAutocomplete<Dimension> | number;
            if (idToDimensionNameMapping) {
                try {
                    const dimensionVectorDimension: Dimension | number = getChunkKeyIndices(digest).dimension;
                    dimension =
                        typeof dimensionVectorDimension === "number" ?
                            (idToDimensionNameMapping[dimensionVectorDimension] ?? dimensionVectorDimension)
                        :   dimensionVectorDimension;
                } catch (_e) {
                    try {
                        dimension = getChunkKeyIndices(digest).dimension;
                    } catch (e) {
                        console.error("[Tab::Entities::getEntityDimensionMappings] Error getting chunk key indices from digest key:", e, "digestKey:", digest);
                        continue;
                    }
                }
            } else {
                dimension = getChunkKeyIndices(digest).dimension;
            }
            entityDimensionMappings[dimension] ??= [];
            let parsedDigest: NBTSchemas.NBTSchemaTypes.Digest;
            try {
                parsedDigest = await entryContentTypeToFormatMap.Digest.parse((await tab.db.get(digest))!);
            } catch (e) {
                console.error("[Tab::Entities::getEntityDimensionMappings] Error parsing digest:", e, "digestKey:", digest);
                continue;
            }
            try {
                entityDimensionMappings[dimension]!.push(...parsedDigest.value.entityIds.value.value.map((v: [number, number]): bigint => toLong(v)));
            } catch (e) {
                console.error(
                    "[Tab::Entities::getEntityDimensionMappings] Error getting entity IDs from digest:",
                    e,
                    "digestKey:",
                    digest,
                    "parsedDigest:",
                    parsedDigest
                );
                continue;
            }
        } finally {
            i++;
            if (t + 15 < Date.now()) {
                updateProgress?.(i, totalDigestEntries);
                signal?.throwIfAborted();
                await sleep(1);
                t = Date.now();
            }
        }
    }
    return entityDimensionMappings;
}

function getEntityDimensionFromMappings(
    key: Buffer,
    entityDimensionMappings: Record<LooseAutocomplete<Dimension>, bigint[]>
): LooseAutocomplete<Dimension> | undefined;
function getEntityDimensionFromMappings(
    key: Buffer,
    entityDimensionMappings: Record<LooseAutocomplete<Dimension>, bigint[]>,
    dimensionNameIdTable: NBTSchemas.NBTSchemaTypes.DimensionNameIdTable
): number | undefined;
function getEntityDimensionFromMappings(
    key: Buffer,
    entityDimensionMappings: Record<LooseAutocomplete<Dimension>, bigint[]>,
    dimensionNameIdTable?: NBTSchemas.NBTSchemaTypes.DimensionNameIdTable
): LooseAutocomplete<Dimension> | number | undefined {
    const entityId: bigint = toLong([getInt32Val(key, key.length - 8), getInt32Val(key, key.length - 4)]);
    for (const dimension in entityDimensionMappings) {
        if (entityDimensionMappings[dimension]?.includes(entityId)) {
            if (dimensionNameIdTable) {
                if (dimensions.includes(dimension as Dimension)) return dimensions.indexOf(dimension as Dimension);
                return dimensionNameIdTable.value.entries.value[dimension]?.value ?? NaN;
            }
            return dimension;
        }
    }
    return undefined;
}

type CopyContextMenuItemValue =
    | {
          /**
           * The value to copy when the context menu item is selected.
           *
           * If not provided, the context menu item cannot be clicked and only the items in the submenu can be clicked.
           */
          value: string;
          /**
           * Additional value format options to show in a submenu for the user to copy.
           */
          formatOptions?: undefined;
      }
    | {
          /**
           * The value to copy when the context menu item is selected.
           *
           * If not provided, the context menu item cannot be clicked and only the items in the submenu can be clicked.
           */
          value?: string | undefined;
          /**
           * Additional value format options to show in a submenu for the user to copy.
           */
          formatOptions: {
              /**
               * The option label.
               */
              label: string;
              /**
               * The value to copy when the option is selected.
               */
              value: string;
          }[];
      };

// eslint-disable-next-line @typescript-eslint/require-await -- TEMP
async function getEntitiesTabContentsRows(data: {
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
    mode: ConfigConstants.views.Entities.EntitiesTabSectionMode;
    entityDimensionMappings?: Record<Dimension, bigint[]> | undefined;
    dimensionNameIdTable?: (NBTSchemas.NBTSchemaTypes.DimensionNameIdTable & Pick<NBT.NBT, "name">) | undefined; // FIXME: This parameter is never provided.
    get updateTablesContents(): ((updateMode: UpdateTablesContentsMode) => Promise<void>) | null;
}): Promise<JSX.Element[]> {
    // const columns = config
    switch (data.mode) {
        // TODO (UX): Use the Intl number formatter on the displayed column values (and maybe have separate formatted and raw copy options).
        case "simple": {
            const columns = config.views.entities.modeSettings.simple.columns;
            return data.keys.map((key: KeyData): JSX.Element => {
                let copyContextMenuItemValue: CopyContextMenuItemValue | null = null as CopyContextMenuItemValue | null;
                function Row(): JSX.Element {
                    const [entryContextMenu_isOpen, entryContextMenu_setOpen] = useState(false);
                    const [entryContextMenu_anchorPoint, entryContextMenu_setAnchorPoint] = useState({ x: 0, y: 0 });
                    function onEntryRightClick(event: JSX.TargetedMouseEvent<HTMLTableRowElement>): void {
                        event.preventDefault();
                        event.stopPropagation();
                        // const clickPosition: { x: number; y: number } = {
                        //     x: event.clientX,
                        //     y: event.clientY,
                        // };
                        // console.log(clickPosition);

                        copyContextMenuItemValue = null;
                        valueCopyContextItemConfiguration: if (rowRef.current && event.target !== null && event.target instanceof Element) {
                            const containerCell: HTMLTableCellElement | null = event.target.closest("td");
                            if (containerCell?.parentElement !== rowRef.current) break valueCopyContextItemConfiguration;
                            if (containerCell.dataset.copyData === undefined) break valueCopyContextItemConfiguration;
                            copyContextMenuItemValue = JSON.parse(containerCell.dataset.copyData) as CopyContextMenuItemValue;
                        }

                        entryContextMenu_setAnchorPoint({ x: event.clientX, y: event.clientY });
                        entryContextMenu_setOpen(true);
                    }
                    function onEntryMiddleClick(_event: TargetedMouseEvent<HTMLTableRowElement>): void {
                        data.tab.openTab(
                            {
                                contentType: "ActorPrefix",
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
                    const rowRef: RefObject<HTMLTableRowElement> = useRef<HTMLTableRowElement>(null);
                    return (
                        <>
                            <ControlledMenu
                                anchorPoint={entryContextMenu_anchorPoint}
                                state={entryContextMenu_isOpen ? "open" : "closed"}
                                direction="right"
                                onClose={(): void => void entryContextMenu_setOpen(false)}
                            >
                                {!data.tab.readonly && (
                                    <MenuItem
                                        onClick={async (): Promise<void> => {
                                            if (!data.tab.db) return;
                                            if (!data.tab.db.isOpen()) return;
                                            if (!data.tab.cachedDBKeys) return;
                                            const deletionSuccess: boolean = await data.tab.db.delete(key.rawKey);
                                            if (!deletionSuccess) {
                                                await dialog.showMessageBox({
                                                    type: "error",
                                                    title: "Error",
                                                    message: "Something went wrong while deleting the entry.",
                                                    buttons: ["OK"],
                                                    noLink: true,
                                                });
                                                return;
                                            }
                                            data.tab.setLevelDBIsModified();
                                            const cachedIndex: number = data.tab.cachedDBKeys.ActorPrefix.findIndex((k: Buffer): boolean =>
                                                key.rawKey.equals(k)
                                            );
                                            if (cachedIndex !== -1) data.tab.cachedDBKeys.ActorPrefix.splice(cachedIndex, 1);
                                            await data.updateTablesContents?.(UpdateTablesContentsMode.ReloadKeysAndTablesContents);
                                        }}
                                    >
                                        Delete LevelDB Entry
                                    </MenuItem>
                                )}
                                {!copyContextMenuItemValue || copyContextMenuItemValue.value !== undefined || !copyContextMenuItemValue.formatOptions ?
                                    <MenuItem
                                        onClick={(_event: ContextMenu_ClickEvent): void => {
                                            // if (!(event.syntheticEvent.currentTarget instanceof HTMLLIElement)) return;
                                            // event.syntheticEvent.currentTarget.ariaDisabled = "true";
                                            // event.syntheticEvent.currentTarget.classList.add("szh-menu__item--disabled");
                                            if (copyContextMenuItemValue?.value === undefined) return;
                                            clipboard.writeText(copyContextMenuItemValue.value);
                                            // copyContextMenuItemValue = null;
                                        }}
                                        disabled={copyContextMenuItemValue?.value === undefined}
                                    >
                                        Copy Cell Value
                                    </MenuItem>
                                :   null}
                                {!!copyContextMenuItemValue?.formatOptions && (
                                    <SubMenu label="Copy Cell Value as...">
                                        {...copyContextMenuItemValue.formatOptions.map(
                                            (formatOption: NonNullable<CopyContextMenuItemValue["formatOptions"]>[number]): JSX.Element => (
                                                <MenuItem
                                                    onClick={(_event: ContextMenu_ClickEvent): void => {
                                                        clipboard.writeText(formatOption.value);
                                                        copyContextMenuItemValue = null;
                                                    }}
                                                >
                                                    {formatOption.label}
                                                </MenuItem>
                                            )
                                        )}
                                    </SubMenu>
                                )}
                            </ControlledMenu>
                            <tr
                                data-key={key.rawKey}
                                onDblClick={(): void => {
                                    data.tab.openTab({
                                        contentType: "ActorPrefix",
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
                                onContextMenu={onEntryRightClick}
                                ref={rowRef}
                            >
                                {columns.map((column: (typeof columns)[number]): JSX.Element => {
                                    switch (column) {
                                        case "DBKey":
                                            return (
                                                <td
                                                    data-copy-data={JSON.stringify({
                                                        formatOptions: [
                                                            { label: "Raw key hex", value: key.rawKey.toString("hex") },
                                                            { label: "Display key", value: key.displayKey },
                                                        ],
                                                    } satisfies CopyContextMenuItemValue)}
                                                >
                                                    {key.displayKey}
                                                </td>
                                            );
                                        case "Name": {
                                            if (key.data === undefined) {
                                                return (
                                                    <td>
                                                        <span style="color: yellow;">Loading...</span>
                                                    </td>
                                                );
                                            }
                                            if (key.data === null) {
                                                return (
                                                    <td>
                                                        <span style="color: red;">N/A</span>
                                                    </td>
                                                );
                                            }
                                            if (key.data.parsed.value.CustomName?.type !== "string") {
                                                return (
                                                    <td>
                                                        <span style="color: red;">null</span>
                                                    </td>
                                                );
                                            }
                                            const cellValue: string = key.data.parsed.value.CustomName.value;
                                            return (
                                                <td data-copy-data={JSON.stringify({ value: cellValue } satisfies CopyContextMenuItemValue)}>{cellValue}</td>
                                            );
                                        }
                                        case "UUID": {
                                            if (key.data === undefined) {
                                                return (
                                                    <td>
                                                        <span style="color: yellow;">Loading...</span>
                                                    </td>
                                                );
                                            }
                                            if (key.data === null) {
                                                return (
                                                    <td>
                                                        <span style="color: red;">N/A</span>
                                                    </td>
                                                );
                                            }
                                            if (key.data.parsed.value.UniqueID?.type !== "long") {
                                                return (
                                                    <td>
                                                        <span style="color: red;">null</span>
                                                    </td>
                                                );
                                            }
                                            const cellValue: string = String(toLong(key.data.parsed.value.UniqueID.value));
                                            return (
                                                <td data-copy-data={JSON.stringify({ value: cellValue } satisfies CopyContextMenuItemValue)}>{cellValue}</td>
                                            );
                                        }
                                        case "TypeID": {
                                            if (key.data === undefined) {
                                                return (
                                                    <td>
                                                        <span style="color: yellow;">Loading...</span>
                                                    </td>
                                                );
                                            }
                                            if (key.data === null) {
                                                return (
                                                    <td>
                                                        <span style="color: red;">N/A</span>
                                                    </td>
                                                );
                                            }
                                            if (key.data.parsed.value.identifier?.type !== "string") {
                                                return (
                                                    <td>
                                                        <span style="color: red;">null</span>
                                                    </td>
                                                );
                                            }
                                            const cellValue: string = key.data.parsed.value.identifier.value;
                                            return (
                                                <td data-copy-data={JSON.stringify({ value: cellValue } satisfies CopyContextMenuItemValue)}>{cellValue}</td>
                                            );
                                        }
                                        case "Location": {
                                            if (key.data === undefined) {
                                                return (
                                                    <td>
                                                        <span style="color: yellow;">Loading...</span>
                                                    </td>
                                                );
                                            }
                                            if (key.data === null) {
                                                return (
                                                    <td>
                                                        <span style="color: red;">N/A</span>
                                                    </td>
                                                );
                                            }
                                            if (key.data.parsed.value.Pos?.type !== "list" || key.data.parsed.value.Pos.value.type !== "float") {
                                                return (
                                                    <td>
                                                        <span style="color: red;">null</span>
                                                    </td>
                                                );
                                            }
                                            const entityDimension =
                                                key.data.parsed.value.DimensionId?.type === "int" ?
                                                    (dimensions[key.data.parsed.value.DimensionId.value] ??
                                                    (data.dimensionNameIdTable ?
                                                        ((): LooseAutocomplete<Dimension> | number => {
                                                            try {
                                                                return dimensionVectorDimensionToIdSync(
                                                                    key.data.parsed.value.DimensionId.value,
                                                                    data.dimensionNameIdTable
                                                                );
                                                            } catch {
                                                                return key.data.parsed.value.DimensionId.value;
                                                            }
                                                        })()
                                                    :   key.data.parsed.value.DimensionId.value))
                                                : data.entityDimensionMappings ?
                                                    (getEntityDimensionFromMappings(key.rawKey, data.entityDimensionMappings) ?? (
                                                        <span style="color: red;">Unknown Dimension</span>
                                                    ))
                                                :   <span style="color: gray;">Dimension Unavailable</span>;
                                            return (
                                                <td
                                                    data-copy-data={JSON.stringify({
                                                        formatOptions: [
                                                            ...(typeof entityDimension === "string" ?
                                                                [
                                                                    ...((
                                                                        key.data.parsed.value.Rotation?.type === "list" &&
                                                                        key.data.parsed.value.Rotation.value.type === "float"
                                                                    ) ?
                                                                        [
                                                                            {
                                                                                label: "TP command with dimension and rotation",
                                                                                value: `/execute in ${entityDimension} run tp ${(key.data.parsed.value.Pos.value.value as number[]).map((v: number): string => JSONB.stringify(v).replace(/(?<=^-?\d+)$/, ".0")).join(" ")} ${(key.data.parsed.value.Rotation.value.value as number[]).map((v: number): string => JSONB.stringify(v)).join(" ")}`,
                                                                            },
                                                                        ]
                                                                    :   []),
                                                                    {
                                                                        label: "TP command with dimension",
                                                                        value: `/execute in ${entityDimension} run tp ${(key.data.parsed.value.Pos.value.value as number[]).map((v: number): string => JSONB.stringify(v).replace(/(?<=^-?\d+)$/, ".0")).join(" ")}`,
                                                                    },
                                                                ]
                                                            :   []),
                                                            ...((
                                                                key.data.parsed.value.Rotation?.type === "list" &&
                                                                key.data.parsed.value.Rotation.value.type === "float"
                                                            ) ?
                                                                [
                                                                    {
                                                                        label: "TP command with rotation",
                                                                        value: `/tp ${(key.data.parsed.value.Pos.value.value as number[]).map((v: number): string => JSONB.stringify(v).replace(/(?<=^-?\d+)$/, ".0")).join(" ")} ${(key.data.parsed.value.Rotation.value.value as number[]).map((v: number): string => JSONB.stringify(v)).join(" ")}`,
                                                                    },
                                                                ]
                                                            :   []),
                                                            {
                                                                label: "TP command",
                                                                value: `/tp ${(key.data.parsed.value.Pos.value.value as number[]).map((v: number): string => JSONB.stringify(v).replace(/(?<=^-?\d+)$/, ".0")).join(" ")}`,
                                                            },
                                                            {
                                                                label: "X Y Z",
                                                                value: (key.data.parsed.value.Pos.value.value as number[])
                                                                    .map((v: number): string => JSONB.stringify(v).replace(/(?<=^-?\d+)$/, ".0"))
                                                                    .join(" "),
                                                            },
                                                            {
                                                                label: "X, Y, Z",
                                                                value: (key.data.parsed.value.Pos.value.value as number[])
                                                                    .map((v: number): string => JSONB.stringify(v))
                                                                    .join(", "),
                                                            },
                                                        ],
                                                    } satisfies CopyContextMenuItemValue)}
                                                >
                                                    {`${(key.data.parsed.value.Pos.value.value as number[]).map((v: number): string => toFixed2(v, 3)).join(", ")} `}
                                                    {entityDimension}
                                                </td>
                                            );
                                        }
                                        case "LocationCompact": {
                                            if (key.data === undefined) {
                                                return (
                                                    <td>
                                                        <span style="color: yellow;">Loading...</span>
                                                    </td>
                                                );
                                            }
                                            if (key.data === null) {
                                                return (
                                                    <td>
                                                        <span style="color: red;">N/A</span>
                                                    </td>
                                                );
                                            }
                                            if (key.data.parsed.value.Pos?.type !== "list" || key.data.parsed.value.Pos.value.type !== "float") {
                                                return (
                                                    <td>
                                                        <span style="color: red;">null</span>
                                                    </td>
                                                );
                                            }
                                            // REVIEW: The rest of the code for this column may have issues.
                                            let entityDimensionID: number | JSX.Element | undefined =
                                                key.data.parsed.value.DimensionId?.type === "int" ? key.data.parsed.value.DimensionId.value : undefined;
                                            let entityDimensionNamespacedID: LooseAutocomplete<Dimension> | undefined;
                                            if (typeof entityDimensionID === "number" && key.data.parsed.value.DimensionId?.type === "int") {
                                                try {
                                                    entityDimensionNamespacedID =
                                                        dimensions[key.data.parsed.value.DimensionId.value] ??
                                                        (data.dimensionNameIdTable ?
                                                            dimensionVectorDimensionToIdSync(key.data.parsed.value.DimensionId.value, data.dimensionNameIdTable)
                                                        :   undefined);
                                                } catch {}
                                            }
                                            if (entityDimensionID === undefined) {
                                                if (data.entityDimensionMappings) {
                                                    entityDimensionNamespacedID = getEntityDimensionFromMappings(key.rawKey, data.entityDimensionMappings);
                                                    if (entityDimensionNamespacedID === undefined) {
                                                        entityDimensionID = (
                                                            <span title="Unknown Dimension" style={{ color: "red" }}>
                                                                !
                                                            </span>
                                                        );
                                                    } else {
                                                        entityDimensionID = dimensionVectorDimensionToInt(entityDimensionNamespacedID as Dimension);
                                                        if (entityDimensionID === -1) {
                                                            if (data.dimensionNameIdTable) {
                                                                entityDimensionID =
                                                                    data.dimensionNameIdTable.value.entries.value[entityDimensionNamespacedID]?.value;
                                                                entityDimensionID ??= (
                                                                    <span
                                                                        title={`Could not find numeric ID for dimension: ${entityDimensionNamespacedID}`}
                                                                        style={{ color: "gray" }}
                                                                    >
                                                                        NaN
                                                                    </span>
                                                                );
                                                            } else {
                                                                entityDimensionID = (
                                                                    <span
                                                                        title={`Dimension namespaced ID: ${entityDimensionNamespacedID}`}
                                                                        style={{ color: "gray" }}
                                                                    >
                                                                        [#]
                                                                    </span>
                                                                );
                                                            }
                                                        }
                                                    }
                                                } else {
                                                    entityDimensionID = (
                                                        <span title="Dimension Unavailable" style={{ color: "gray" }}>
                                                            ?
                                                        </span>
                                                    );
                                                }
                                            }
                                            return (
                                                <td
                                                    data-copy-data={JSON.stringify({
                                                        formatOptions: [
                                                            ...(entityDimensionNamespacedID !== undefined ?
                                                                [
                                                                    ...((
                                                                        key.data.parsed.value.Rotation?.type === "list" &&
                                                                        key.data.parsed.value.Rotation.value.type === "float"
                                                                    ) ?
                                                                        [
                                                                            {
                                                                                label: "TP command with dimension and rotation",
                                                                                value: `/execute in ${entityDimensionNamespacedID} run tp ${(key.data.parsed.value.Pos.value.value as number[]).map((v: number): string => JSONB.stringify(v).replace(/(?<=^-?\d+)$/, ".0")).join(" ")} ${(key.data.parsed.value.Rotation.value.value as number[]).map((v: number): string => JSONB.stringify(v)).join(" ")}`,
                                                                            },
                                                                        ]
                                                                    :   []),
                                                                    {
                                                                        label: "TP command with dimension",
                                                                        value: `/execute in ${entityDimensionNamespacedID} run tp ${(key.data.parsed.value.Pos.value.value as number[]).map((v: number): string => JSONB.stringify(v).replace(/(?<=^-?\d+)$/, ".0")).join(" ")}`,
                                                                    },
                                                                ]
                                                            :   []),
                                                            ...((
                                                                key.data.parsed.value.Rotation?.type === "list" &&
                                                                key.data.parsed.value.Rotation.value.type === "float"
                                                            ) ?
                                                                [
                                                                    {
                                                                        label: "TP command with rotation",
                                                                        value: `/tp ${(key.data.parsed.value.Pos.value.value as number[]).map((v: number): string => JSONB.stringify(v).replace(/(?<=^-?\d+)$/, ".0")).join(" ")} ${(key.data.parsed.value.Rotation.value.value as number[]).map((v: number): string => JSONB.stringify(v)).join(" ")}`,
                                                                    },
                                                                ]
                                                            :   []),
                                                            {
                                                                label: "TP command",
                                                                value: `/tp ${(key.data.parsed.value.Pos.value.value as number[]).map((v: number): string => JSONB.stringify(v).replace(/(?<=^-?\d+)$/, ".0")).join(" ")}`,
                                                            },
                                                            {
                                                                label: "X Y Z",
                                                                value: (key.data.parsed.value.Pos.value.value as number[])
                                                                    .map((v: number): string => JSONB.stringify(v).replace(/(?<=^-?\d+)$/, ".0"))
                                                                    .join(" "),
                                                            },
                                                            {
                                                                label: "X, Y, Z",
                                                                value: (key.data.parsed.value.Pos.value.value as number[])
                                                                    .map((v: number): string => JSONB.stringify(v))
                                                                    .join(", "),
                                                            },
                                                        ],
                                                    } satisfies CopyContextMenuItemValue)}
                                                >
                                                    {`${(key.data.parsed.value.Pos.value.value as number[]).map((v: number): string => toFixed2(v, 0)).join(",")} `}
                                                    {entityDimensionID}
                                                </td>
                                            );
                                        }
                                        case "Rotation":
                                            if (key.data === undefined) {
                                                return (
                                                    <td>
                                                        <span style="color: yellow;">Loading...</span>
                                                    </td>
                                                );
                                            }
                                            if (key.data === null) {
                                                return (
                                                    <td>
                                                        <span style="color: red;">N/A</span>
                                                    </td>
                                                );
                                            }
                                            if (key.data.parsed.value.Rotation?.type !== "list" || key.data.parsed.value.Rotation.value.type !== "float") {
                                                return (
                                                    <td>
                                                        <span style="color: red;">null</span>
                                                    </td>
                                                );
                                            }
                                            return (
                                                <td
                                                    data-copy-data={JSON.stringify({
                                                        formatOptions: [
                                                            {
                                                                label: "Rotation TP command",
                                                                value: `/tp ~~~ ${(key.data.parsed.value.Rotation.value.value as number[]).map((v: number): string => JSONB.stringify(v)).join(" ")}`,
                                                            },
                                                            {
                                                                label: "Y X",
                                                                value: (key.data.parsed.value.Rotation.value.value as number[])
                                                                    .map((v: number): string => JSONB.stringify(v))
                                                                    .join(" "),
                                                            },
                                                            {
                                                                label: "Y, X",
                                                                value: (key.data.parsed.value.Rotation.value.value as number[])
                                                                    .map((v: number): string => JSONB.stringify(v))
                                                                    .join(", "),
                                                            },
                                                        ],
                                                    } satisfies CopyContextMenuItemValue)}
                                                >
                                                    {(key.data.parsed.value.Rotation.value.value as number[])
                                                        .map((v: number): string => JSONB.stringify(v))
                                                        .join(", ")}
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
                        </>
                    );
                }
                return <Row />;
            });
        }
        // TODO: Maybe add an error message here?
        // no default
    }
}
