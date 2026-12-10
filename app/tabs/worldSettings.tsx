import type { JSX, RefObject, TargetedMouseEvent } from "preact";
import _React, { render, useEffect, useLayoutEffect, useRef } from "preact/compat";
import { LoadingScreenContents } from "../app";
import EditorWidgetOverlayBar, { type EditorWidgetOverlayBarWidgetRegistry } from "../components/EditorWidgetOverlayBar";
import { type EntryContentTypeFormatData, entryContentTypeToFormatMap, getContentTypeFromDBKey } from "mcbe-leveldb";
import { stringifyError } from "../../src/utils/miscUtils";
import BinaryHexEditor, { initHexEditorDataStorageObjectProps, type HexEditorDataStorageObject } from "../components/BinaryHexEditor";
import { EditorRenderFailureNotice } from "../components/failureNotices";
import Notice from "../components/Notice";
import PrismarineNBTEditor from "../components/PrismarineNBTEditor";
import SNBTEditor from "../components/SNBTEditor";
import TreeEditor from "../components/TreeEditor";
import { WorldSettingsEditor } from "../components/WorldSettingsEditor";

/**
 * Props for the {@link WorldSettingsTab} component.
 */
export interface WorldSettingsTabProps {
    tab: TabManagerSubTab;
}

/**
 * The world settings tab.
 *
 * This tab currently only allows you to edit `level.dat` but in the future is planned to have options for changing the world name, world icon, and other settings stored in other locations (like the `game_flatworldlayers` LevelDB key).
 *
 * @param props The props for the component.
 * @returns The JSX element.
 */
export default function WorldSettingsTab(props: WorldSettingsTabProps): JSX.Element {
    // TODO: There should be an additional mode for this tab that has options for changing the world name and the world icon.
    // TODO // TEST (Important): See what happens if level.dat_new, level.dat, and level.dat_old are present; see which ones remain and what they turn into.
    const containerRef: RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
    const viewOptionsRefs = {
        viewOptionsContainer: useRef<HTMLDivElement>(null),
        viewOptionsTabbedSelector: useRef<HTMLDivElement>(null),
    };
    const widgetRegistryRef: RefObject<EditorWidgetOverlayBarWidgetRegistry> = useRef<EditorWidgetOverlayBarWidgetRegistry>(null);
    function fakeAssertIsValidOptionsType(
        options: typeof props.tab.currentState.options
    ): asserts options is Extract<typeof props.tab.currentState.options, { viewMode?: any }> {
        void options;
    }
    const asyncMode: boolean = !props.tab.currentState.options.dataStorageObject;
    fakeAssertIsValidOptionsType(props.tab.currentState.options);
    props.tab.currentState.options.viewMode ??= "node";
    let dataLoadFailureNoticeReasonExists: boolean = false;
    let dataLoadFailureNoticeReason: unknown = null;
    let levelDBOpenFailure: boolean = false;
    let levelDBCorrupted: boolean = false;
    let missingLevelDBKey: boolean = false;
    function LevelDBOpenFailureNotice(): JSX.Element {
        if (props.tab.parentTab.errorDueToEncryptedLevelDB) {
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
            props.tab.parentTab.errorOnDBOpen instanceof Error &&
            props.tab.parentTab.errorOnDBOpen.name === "Error" &&
            (props.tab.parentTab.errorOnDBOpen.message.startsWith("Corruption: ") ||
                props.tab.parentTab.errorOnDBOpen.message.startsWith("Error: Corruption: "))
        ) {
            return (
                <div style="display: flex; width: -webkit-fill-available; height: -webkit-fill-available; overflow: auto; flex: 1; flex-direction: column; align-items: center; justify-content: start;">
                    <Notice title="Corrupted LevelDB" subtitle="The LevelDB is corrupted." detail={null} image="connection_error" style={{ height: "auto" }} />
                    <div style={{ color: "red", fontFamily: "monospace", whiteSpace: "pre" }}>{stringifyError(props.tab.parentTab.errorOnDBOpen)}</div>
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
                <div style={{ color: "red", fontFamily: "monospace", whiteSpace: "pre" }}>{stringifyError(props.tab.parentTab.errorOnDBOpen)}</div>
            </div>
        );
    }
    function LevelDBCorruptionNotice(): JSX.Element {
        return (
            <div style="display: flex; width: -webkit-fill-available; height: -webkit-fill-available; overflow: auto; flex: 1; flex-direction: column; align-items: center; justify-content: start;">
                <Notice title="Corrupted LevelDB" subtitle="The LevelDB is corrupted." detail={null} image="connection_error" style={{ height: "auto" }} />
                <div style={{ color: "red", fontFamily: "monospace", whiteSpace: "pre" }}>{stringifyError(props.tab.parentTab.corruptedDBError)}</div>
            </div>
        );
    }
    function DataLoadFailureNotice({ reason }: { reason: unknown }): JSX.SpecificElement<"div"> {
        return (
            <div style="display: flex; width: -webkit-fill-available; height: -webkit-fill-available; overflow: auto; flex: 1; flex-direction: column; align-items: center; justify-content: center;">
                <Notice
                    title="Failed to Load Data"
                    subtitle={null}
                    detail="An error occurred while loading the data, it may be corrupted or invalid. Try loading the data in raw mode instead by using the button below."
                    image="generic_error"
                    style={{ height: "auto" }}
                />
                <button
                    type="button"
                    title="Reopens the editor in raw mode, allowing you to edit unparseable data as binary data in the hex editor."
                    class="genericRoundButton"
                    onClick={(event: TargetedMouseEvent<HTMLButtonElement>): void => {
                        if (!props.tab) throw new ReferenceError("props.tab is undefined.");
                        event.preventDefault();
                        if (event.currentTarget.disabled) return;
                        event.currentTarget.blur();
                        event.currentTarget.disabled = true;
                        try {
                            // await props.tab.loadData(true);
                            props.tab.rawMode = true;
                            fakeAssertIsValidOptionsType(props.tab.currentState.options);
                            props.tab.currentState.options.viewMode = "raw";
                            if (props.tab.parentTab.selectedTab !== props.tab) return;
                            props.tab.parentTab.emit("reloadCurrentSubTab");
                        } finally {
                            event.currentTarget.disabled = false;
                        }
                    }}
                >
                    Load Data in Raw Mode
                </button>
                <div style={{ color: "red", fontFamily: "monospace", whiteSpace: "pre" }}>{stringifyError(reason)}</div>
            </div>
        );
    }
    // TODO: Style this better.
    function MissingLevelDBKeyNotice(): JSX.SpecificElement<"div"> {
        return (
            <div>
                <h2>
                    The{" "}
                    {props.tab.target.type === "File" ?
                        "File"
                    : props.tab.target.type === "ChunksDatEntry" ?
                        "chunks.dat entry"
                    : props.tab.target.type === "LevelDBEntry" ?
                        "LevelDB key"
                    :   "?"}{" "}
                    associated with this sub-tab does not exist.
                </h2>
                {((): boolean => {
                    if (props.tab.target.type === "File") return false;
                    if (props.tab.target.type === "ChunksDatEntry") return false;
                    const contentType = props.tab.contentType === "Unknown" ? getContentTypeFromDBKey(props.tab.target.key) : props.tab.contentType;
                    const format: EntryContentTypeFormatData = props.tab.formatData ?? entryContentTypeToFormatMap[contentType];
                    if (!((format.type === "NBT") /*  || (format.type === "custom" && format.resultType === "JSONNBT") */)) return false;
                    return true;
                })() && (
                    <button
                        type="button"
                        onClick={async (): Promise<void> => {
                            if (props.tab.target.type === "File") return;
                            if (props.tab.target.type === "ChunksDatEntry") return;
                            const contentType = props.tab.contentType === "Unknown" ? getContentTypeFromDBKey(props.tab.target.key) : props.tab.contentType;
                            const format: EntryContentTypeFormatData = props.tab.formatData ?? entryContentTypeToFormatMap[contentType];
                            if (!((format.type === "NBT") /*  || (format.type === "custom" && format.resultType === "JSONNBT") */)) return;
                            if (!format.defaultValue) return; // TEMP: Remove this when a manual default value is added.
                            // TODO: Make this determine the default values dynamically (it should have maybe an option for Minecraft version, and work outside of this tab type) so as not to insert invalid data.
                            await props.tab.parentTab.db!.put(props.tab.target.key, format.defaultValue);
                            missingLevelDBKey = false;
                            triggerLoadData();
                        }}
                    >
                        Create LevelDB Entry
                    </button>
                )}
            </div>
        );
    }
    const format: EntryContentTypeFormatData = props.tab.formatData ?? (entryContentTypeToFormatMap[props.tab.contentType] as EntryContentTypeFormatData);
    async function loadData(): Promise<void> {
        if (props.tab.target.type === "LevelDBEntry" && !props.tab.parentTab.db?.isOpen() && !((await props.tab.parentTab.awaitDBOpen) ?? true)) {
            throw new Error("LevelDB open failure.");
        }
        if (props.tab.target.type === "LevelDBEntry" && props.tab.parentTab.db?.isOpen() && props.tab.parentTab.corruptedDBError) {
            throw new Error("LevelDB corrupted.");
        }
        // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
        formatTypeSwitch: switch (format.type) {
            case "NBT": {
                await props.tab.loadData();
                if (props.tab.currentState.options.dataStorageObject) {
                    initHexEditorDataStorageObjectProps(props.tab.currentState.options.dataStorageObject);
                    props.tab.currentState.options.dataStorageObject.treeEditor = { scrollTop: 0, expansionData: {} };
                }
                break;
            }
            case "custom": {
                // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
                switch (format.resultType) {
                    case "JSONNBT": {
                        await props.tab.loadData();
                        if (props.tab.currentState.options.dataStorageObject) {
                            initHexEditorDataStorageObjectProps(props.tab.currentState.options.dataStorageObject);
                            props.tab.currentState.options.dataStorageObject.treeEditor = { scrollTop: 0, expansionData: {} };
                        }
                        break formatTypeSwitch;
                    }
                    default:
                        throw new TypeError(
                            `The content type "${props.tab.contentType}" is not supported in the world settings editor. (format type: ${format.type}, result type: ${format.resultType})`
                        );
                }
            }
            default:
                throw new TypeError(`The content type "${props.tab.contentType}" is not supported in the world settings editor. (format type: ${format.type})`);
        }
    }
    function triggerLoadData(): void {
        loadData().then(
            (): void => {
                reloadContents();
            },
            (reason: unknown): void => {
                if (containerRef.current) {
                    if (reason instanceof Error && reason.message === "LevelDB open failure.") {
                        render(null, containerRef.current);
                        render(<LevelDBOpenFailureNotice />, containerRef.current);
                        levelDBOpenFailure = true;
                        return;
                    }
                    if (reason instanceof Error && reason.message === "LevelDB corrupted.") {
                        render(null, containerRef.current);
                        render(<LevelDBCorruptionNotice />, containerRef.current);
                        levelDBCorrupted = true;
                        return;
                    }
                    if (reason instanceof Error && reason.message === "The LevelDB key associated with this sub-tab does not exist.") {
                        render(null, containerRef.current);
                        render(<MissingLevelDBKeyNotice />, containerRef.current);
                        missingLevelDBKey = true;
                        return;
                    }
                    if (reason instanceof Error && reason.message.startsWith("The chunks.dat file associated with this sub-tab does not exist:")) {
                        render(null, containerRef.current);
                        render(<MissingLevelDBKeyNotice />, containerRef.current);
                        missingLevelDBKey = true;
                        return;
                    }
                    if (reason instanceof Error && reason.message.startsWith("The file associated with this sub-tab does not exist:")) {
                        render(null, containerRef.current);
                        render(<MissingLevelDBKeyNotice />, containerRef.current);
                        missingLevelDBKey = true;
                        return;
                    }
                    render(null, containerRef.current);
                    render(<DataLoadFailureNotice reason={reason} />, containerRef.current);
                    dataLoadFailureNoticeReasonExists = true;
                    dataLoadFailureNoticeReason = reason;
                }
                console.error(reason);
            }
        );
    }
    if (!props.tab.currentState.options.dataStorageObject) triggerLoadData();
    if (!asyncMode && props.tab.currentState.options.dataStorageObject) {
        useLayoutEffect((): void => {
            if (!containerRef.current) return;
            fakeAssertIsValidOptionsType(props.tab.currentState.options);
            try {
                render(<Contents props={props} options={props.tab.currentState.options} />, containerRef.current);
            } catch (e) {
                reportError(e);
                render(<EditorRenderFailureNotice reason={e} viewMode={props.tab.currentState.options.viewMode} />, containerRef.current);
            }
        });
    }
    useEffect((): (() => void) => {
        return (): void => {
            if (containerRef.current) render(null, containerRef.current);
        };
    });
    function reloadContents(): void {
        if (!containerRef.current) return;
        fakeAssertIsValidOptionsType(props.tab.currentState.options);
        if (levelDBOpenFailure && !props.tab.currentState.options.dataStorageObject) {
            render(null, containerRef.current);
            render(<LevelDBOpenFailureNotice />, containerRef.current);
            return;
        }
        if (levelDBCorrupted && !props.tab.currentState.options.dataStorageObject) {
            render(null, containerRef.current);
            render(<LevelDBCorruptionNotice />, containerRef.current);
            return;
        }
        if (dataLoadFailureNoticeReasonExists && !props.tab.currentState.options.dataStorageObject) {
            render(null, containerRef.current);
            render(<DataLoadFailureNotice reason={dataLoadFailureNoticeReason} />, containerRef.current);
            return;
        }
        if (missingLevelDBKey && !props.tab.currentState.options.dataStorageObject) {
            render(null, containerRef.current);
            render(<MissingLevelDBKeyNotice />, containerRef.current);
            return;
        }
        render(null, containerRef.current);
        try {
            render(<Contents props={props} options={props.tab.currentState.options} />, containerRef.current);
        } catch (e) {
            reportError(e);
            render(<EditorRenderFailureNotice reason={e} viewMode={props.tab.currentState.options.viewMode} />, containerRef.current);
        }
    }
    function Contents(props: {
        props: WorldSettingsTabProps;
        options: Extract<WorldSettingsTabProps["tab"]["currentState"]["options"], { viewMode?: any }>;
    }): JSX.Element {
        useEffect((): (() => void) => {
            // IDEA: Maybe put this in a separate view mode instead.
            const widgetID: string = `GenericNBTEditorReenableAchievements_${Date.now()}_${Math.floor(Math.random() * 1000000)}`;
            registerButtons: {
                if (1) break registerButtons; // TEMP
                if (!containerRef.current) break registerButtons;
                if (!widgetRegistryRef.current || props.props.tab.readonly) break registerButtons;
                // CAUTION: This currently only shows the buttons if the LevelDat data is in NBTCompound format, not NBT.
                if (props.options.type !== "LevelDat" || props.props.tab.rawMode || props.options.dataStorageObject?.dataType !== "NBTCompound") {
                    break registerButtons;
                }
                // TODO: Add a check here for if achievements are enabled or not.
                widgetRegistryRef.current.registerWidget(
                    <div class="widget-overlay tabbed-selector float-right" style={{ float: "right" }}>
                        <button
                            type="button"
                            title=""
                            onClick={async (event: TargetedMouseEvent<HTMLButtonElement>): Promise<void> => {
                                event.preventDefault();
                                if (event.currentTarget.disabled) return;
                                event.currentTarget.blur();
                                event.currentTarget.disabled = true;
                                try {
                                    void (await Promise.resolve());
                                } finally {
                                    if (event.currentTarget) event.currentTarget.disabled = false;
                                }
                            }}
                        >
                            Reenable Achievements
                        </button>
                    </div>,
                    widgetID,
                    -1
                );
                return (): void => {
                    if (widgetRegistryRef.current && !props.props.tab.readonly) {
                        widgetRegistryRef.current.unregisterWidget(widgetID);
                    }
                };
            }
            return (): void => {};
        });
        // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
        switch (props.options.viewMode) {
            case "WorldSettings":
                return (
                    <WorldSettingsEditor
                        dataStorageObject={props.props.tab.currentState.options.dataStorageObject! as never}
                        tab={props.props.tab}
                        readonly={props.props.tab.readonly}
                        overlayBarRegistry={widgetRegistryRef.current ?? undefined}
                    />
                );
            case "node":
                return (
                    <TreeEditor
                        dataStorageObject={props.props.tab.currentState.options.dataStorageObject! as never}
                        onValueChange={(): undefined => {
                            props.props.tab.hasUnsavedChanges = true;
                            delete props.props.tab.currentState.options.dataStorageObject?.lastEditedInModel;
                        }}
                        readonly={props.props.tab.readonly}
                        overlayBarRegistry={widgetRegistryRef.current ?? undefined}
                    />
                );
            case "jsonnbt":
                return (
                    <PrismarineNBTEditor
                        dataStorageObject={props.props.tab.currentState.options.dataStorageObject!}
                        onValueChange={(): undefined => {
                            props.props.tab.hasUnsavedChanges = true;
                        }}
                        readonly={props.props.tab.readonly}
                        path={`tab://${props.props.tab.parentTab.id}/${props.props.tab.id}/jsonnbt`}
                        contentType={props.options.type}
                        triggerSave={(): void => {
                            void props.props.tab.parentTab.save();
                        }}
                        tab={props.props.tab}
                    />
                );
            case "snbt":
                return (
                    <SNBTEditor
                        dataStorageObject={props.props.tab.currentState.options.dataStorageObject!}
                        onValueChange={(): undefined => {
                            props.props.tab.hasUnsavedChanges = true;
                        }}
                        readonly={props.props.tab.readonly}
                        path={`tab://${props.props.tab.parentTab.id}/${props.props.tab.id}/snbt`}
                        contentType={props.options.type}
                        triggerSave={(): void => {
                            void props.props.tab.parentTab.save();
                        }}
                        tab={props.props.tab}
                    />
                );
            case "raw":
                return (
                    <BinaryHexEditor
                        tab={props.props.tab}
                        dataStorageObject={props.props.tab.currentState.options.dataStorageObject! as HexEditorDataStorageObject}
                        onValueChange={(): undefined => {
                            props.props.tab.hasUnsavedChanges = true;
                            delete props.props.tab.currentState.options.dataStorageObject?.lastEditedInModel;
                        }}
                        readonly={props.props.tab.readonly}
                        contentType={props.options.type}
                        overlayBarRegistry={widgetRegistryRef.current ?? undefined}
                    />
                );
            // return (
            //     <UnderConstruction
            //         subtitle="This view mode is under construction."
            //         detail={`This view mode is still a work in progress: ${String(props.options.viewMode)}`}
            //     />
            // );
            default:
                return <span style="color: red;">Unsupported view mode: {String(props.options.viewMode)}</span>;
        }
    }
    return (
        <div style="width: 100%; height: 100%; display: flex; flex-direction: column;">
            <EditorWidgetOverlayBar widgetRegistryRef={widgetRegistryRef} barContainerRef={viewOptionsRefs.viewOptionsContainer}>
                <div class="widget-overlay tabbed-selector" ref={viewOptionsRefs.viewOptionsTabbedSelector}>
                    <button
                        type="button"
                        class={props.tab.currentState.options.viewMode === "WorldSettings" ? "selected" : ""}
                        onClick={(event: TargetedMouseEvent<HTMLButtonElement>): void => {
                            if (event.currentTarget.classList.contains("selected")) return;
                            fakeAssertIsValidOptionsType(props.tab.currentState.options);
                            $(event.currentTarget).siblings("button").removeClass("selected");
                            $(event.currentTarget).addClass("selected");
                            props.tab.currentState.options.viewMode = "WorldSettings";
                            reloadContents();
                        }}
                    >
                        World Settings
                        {props.tab.specialTabID !== "world-settings" ?
                            props.tab.target.type === "File" ?
                                " (File)"
                            :   " (Entry)"
                        :   ""}
                    </button>
                    <button
                        type="button"
                        class={props.tab.currentState.options.viewMode === "node" ? "selected" : ""}
                        onClick={(event: TargetedMouseEvent<HTMLButtonElement>): void => {
                            if (event.currentTarget.classList.contains("selected")) return;
                            fakeAssertIsValidOptionsType(props.tab.currentState.options);
                            $(event.currentTarget).siblings("button").removeClass("selected");
                            $(event.currentTarget).addClass("selected");
                            props.tab.currentState.options.viewMode = "node";
                            reloadContents();
                        }}
                    >
                        Node
                    </button>
                    <button
                        type="button"
                        class={props.tab.currentState.options.viewMode === "jsonnbt" ? "selected" : ""}
                        onClick={(event: TargetedMouseEvent<HTMLButtonElement>): void => {
                            if (event.currentTarget.classList.contains("selected")) return;
                            fakeAssertIsValidOptionsType(props.tab.currentState.options);
                            $(event.currentTarget).siblings("button").removeClass("selected");
                            $(event.currentTarget).addClass("selected");
                            props.tab.currentState.options.viewMode = "jsonnbt";
                            reloadContents();
                        }}
                    >
                        Prismarine-NBT
                    </button>
                    <button
                        type="button"
                        class={props.tab.currentState.options.viewMode === "snbt" ? "selected" : ""}
                        onClick={(event: TargetedMouseEvent<HTMLButtonElement>): void => {
                            if (event.currentTarget.classList.contains("selected")) return;
                            fakeAssertIsValidOptionsType(props.tab.currentState.options);
                            $(event.currentTarget).siblings("button").removeClass("selected");
                            $(event.currentTarget).addClass("selected");
                            props.tab.currentState.options.viewMode = "snbt";
                            reloadContents();
                        }}
                    >
                        SNBT
                    </button>
                    <button
                        type="button"
                        class={props.tab.currentState.options.viewMode === "raw" ? "selected" : ""}
                        onClick={(event: TargetedMouseEvent<HTMLButtonElement>): void => {
                            if (event.currentTarget.classList.contains("selected")) return;
                            fakeAssertIsValidOptionsType(props.tab.currentState.options);
                            $(event.currentTarget).siblings("button").removeClass("selected");
                            $(event.currentTarget).addClass("selected");
                            props.tab.currentState.options.viewMode = "raw";
                            reloadContents();
                        }}
                    >
                        Raw
                    </button>
                </div>
            </EditorWidgetOverlayBar>
            <div class="fix-scroll-lag" style="flex: 1; overflow: auto; display: flex; flex-direction: column;" ref={containerRef}>
                {(asyncMode || !props.tab.currentState.options.dataStorageObject) && <LoadingScreenContents />}
            </div>
        </div>
    );
}
