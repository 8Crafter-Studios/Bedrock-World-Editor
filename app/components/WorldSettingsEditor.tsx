import { dialog } from "@electron/remote";
import { ControlledMenu, MenuItem } from "@szhsin/react-menu";
import type { NBTSchemas } from "mcbe-leveldb";
import mergeRefs from "merge-refs";
import path from "node:path";
import type { JSX, RefObject, TargetedMouseEvent } from "preact";
import { render, useEffect, useRef, useState } from "preact/compat";
import type { EditorWidgetOverlayBarWidgetRegistry } from "./EditorWidgetOverlayBar";
import Notice from "./Notice";

/**
 * The data storage object for the {@link WorldSettingsEditor}.
 */
export type WorldSettingsEditorDataStorageObject = {
    /**
     * The options for the {@link WorldSettingsEditor}.
     */
    WorldSettingsEditor: {
        $TODO?: never;
    };
} & GenericDataStorageObject;

/**
 * The properties for the {@link WorldSettingsEditor} component.
 */
export interface WorldSettingsEditorProps {
    /**
     * The tab associated with this editor.
     */
    tab: TabManagerSubTab;
    dataStorageObject: WorldSettingsEditorDataStorageObject;
    readonly?: boolean | undefined;
    containerRef?: RefObject<HTMLDivElement> | undefined;
    interactionRef?: RefObject<WorldSettingsEditorInteraction> | undefined;
    /**
     * An optional overlay bar widget registry to allow the map editor to register widgets for the overlay bar.
     *
     * @default undefined
     */
    overlayBarRegistry?: EditorWidgetOverlayBarWidgetRegistry | undefined;
}

/**
 * An interface containing methods to interacting with the map editor.
 */
export interface WorldSettingsEditorInteraction {
    refreshData(): void;
}

/**
 * The world settings editor.
 *
 * @param props The props for the component.
 * @returns The JSX element.
 *
 * @throws {Error} If the data type is invalid or not supported by the world settings editor.
 */
export function WorldSettingsEditor(props: WorldSettingsEditorProps): JSX.Element {
    const containerRef: RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
    const thumbnailRef: RefObject<HTMLImageElement> = useRef<HTMLImageElement>(null);
    const achievementsStatusRef: RefObject<HTMLParagraphElement> = useRef<HTMLParagraphElement>(null);
    const achievementsDisabledReasonsContainerRef: RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
    const achievementsDisabledReasonsRef: RefObject<HTMLUListElement> = useRef<HTMLUListElement>(null);
    const achievementsDisablingRisksContainerRef: RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
    const achievementsDisablingRisksRef: RefObject<HTMLUListElement> = useRef<HTMLUListElement>(null);
    if (props.dataStorageObject.dataType !== "NBT" && props.dataStorageObject.dataType !== "NBTCompound") {
        throw new Error(`Invalid data type for WorldSettingsEditor: ${props.dataStorageObject.dataType}`);
    }

    let stopCurrentInteraction: (() => void) | undefined;
    let data: NBTSchemas.NBTSchemaTypes.LevelDat = (
        props.dataStorageObject.dataType === "NBT" ? props.dataStorageObject.data.parsed
        : props.dataStorageObject.dataType === "NBTCompound" ? props.dataStorageObject.data
        : (props.dataStorageObject as GenericDataStorageObject).data) as NBTSchemas.NBTSchemaTypes.LevelDat;
    function refreshData(): void {
        data = (
            props.dataStorageObject.dataType === "NBT" ? props.dataStorageObject.data.parsed
            : props.dataStorageObject.dataType === "NBTCompound" ? props.dataStorageObject.data
            : props.dataStorageObject.data) as NBTSchemas.NBTSchemaTypes.LevelDat;
    }
    if (props.interactionRef) {
        props.interactionRef.current = {
            refreshData,
        };
    }
    function markTabAsModified(): void {
        props.tab.hasUnsavedChanges = true;
        delete props.tab.currentState.options.dataStorageObject?.lastEditedInModel;
    }

    // const [WorldSettingsEditorAddMarkerMenu_isOpen, WorldSettingsEditorAddMarkerMenu_setOpen] = useState(false);
    // const [WorldSettingsEditorAddMarkerMenu_anchorPoint, WorldSettingsEditorAddMarkerMenu_setAnchorPoint] = useState({ x: 0, y: 0 });

    useEffect((): (() => void) => {
        // const widgetID: string = `WorldSettingsEditor_${Date.now()}_${Math.floor(Math.random() * 1000000)}`;
        if (thumbnailRef.current) {
            refreshData();
            // stopCurrentInteraction = void function a(): void {};
            stopCurrentInteraction = void function stopCurrentInteractionCallback(): void {
                // TODO
                stopCurrentInteraction = undefined;
            };
            // if (props.overlayBarRegistry && !props.readonly) {
            //     props.overlayBarRegistry.registerWidget(
            //         <div class="widget-overlay tabbed-selector float-right" style={{ float: "right" }}>
            //             <button
            //                 type="button"
            //                 title="Byte"
            //                 class="image-only-button"
            //                 onClick={(event: JSX.TargetedMouseEvent<HTMLButtonElement>): void => {
            //                     if (!containerRef.current) return;
            //                     WorldSettingsEditorAddMarkerMenu_setAnchorPoint({ x: event.clientX, y: event.clientY });
            //                     WorldSettingsEditorAddMarkerMenu_setOpen(true);
            //                 }}
            //             >
            //                 <img
            //                     src="resource://images/ui/glyphs/map_green_arrow_marker.png"
            //                     style={{ width: "16px", imageRendering: "pixelated" }}
            //                     aria-hidden="true"
            //                 />
            //             </button>
            //         </div>,
            //         widgetID,
            //         -1
            //     );
            // }
        }
        return (): void => {
            stopCurrentInteraction?.();
            // if (props.overlayBarRegistry && !props.readonly) {
            //     props.overlayBarRegistry.unregisterWidget(widgetID);
            // }
        };
    });
    const [WorldSettingsEditorThumbnailContextMenu_isOpen, WorldSettingsEditorThumbnailContextMenu_setOpen] = useState(false);
    const [WorldSettingsEditorThumbnailContextMenu_anchorPoint, WorldSettingsEditorThumbnailContextMenu_setAnchorPoint] = useState({ x: 0, y: 0 });
    function onThumbnailRightClick(event: TargetedMouseEvent<HTMLImageElement>): void {
        event.preventDefault();
        event.stopPropagation();
        // const clickPosition: { x: number; y: number } = {
        //     x: event.clientX,
        //     y: event.clientY,
        // };
        // console.log(clickPosition);

        WorldSettingsEditorThumbnailContextMenu_setAnchorPoint({ x: event.clientX, y: event.clientY });
        WorldSettingsEditorThumbnailContextMenu_setOpen(true);
    }
    void onThumbnailRightClick; // TEMP
    /**
     * A reason that is currently causing achievements to be disabled.
     *
     * This should only include reasons that will disable achievements upon loading the world
     * (so if it causes edit world to show achievements as disabled, and if you change something in the Minecraft edit world screen then it actually disables achievements,
     * but if you just play the world achievements still work, then it should not be included in this type but inlcuded in the {@link AchievementsDisablingRisk} type instead).
     */
    type AchievementsDisabledReason =
        | "hasBeenLoadedInCreative"
        | "creativeMode"
        // | "cheatsEnabled"
        | "commandsEnabled"
        | "educationFeaturesEnabled"
        | "behavior_pack_missing_product_type" /* TEST */ /* TODO */;
    /**
     * A risk of redisabling achievements.
     *
     * This should only include reasons that will only disable achievements if you edit the world in the Minecraft edit world screen, change something, and then save those changes.
     *
     * Reasons in this type will not disable achievements by just playing the world.
     */
    type AchievementsDisablingRisk = "experiments" | "flat_world";

    function checkAchievementsDisabled(): AchievementsDisabledReason[] | false {
        // TODO: Add checks for the things that disable achievements.
        const achievementsDisabledReasons: AchievementsDisabledReason[] = [];
        if (data.value.hasBeenLoadedInCreative?.value === 1) achievementsDisabledReasons.push("hasBeenLoadedInCreative"); // TEST: See if this actually causes achievements to be disabled.
        if (data.value.GameType?.value === 1) achievementsDisabledReasons.push("creativeMode"); // TEST: See if this actually causes achievements to be redisabled.
        // if (data.value.cheatsEnabled?.value === 1) achievementsDisabledReasons.push("cheatsEnabled");
        if (data.value.commandsEnabled?.value === 1) achievementsDisabledReasons.push("commandsEnabled");
        if (data.value.educationFeaturesEnabled?.value === 1) achievementsDisabledReasons.push("educationFeaturesEnabled");
        return achievementsDisabledReasons.length ? achievementsDisabledReasons : false;
    }

    function getEnabledExperiments():
        | LooseAutocomplete<
              Exclude<
                  keyof {
                      [key in keyof NonNullable<NBTSchemas.NBTSchemaTypes.LevelDat["value"]["experiments"]>["value"] as string extends key ? never
                      : number extends key ? never
                      : key]: never;
                  },
                  "experiments_ever_used" | "saved_with_toggled_experiments"
              >
          >[]
        | false {
        if (!data.value.experiments?.value) return false;
        const enabledExperiments: string[] = Object.keys(data.value.experiments.value).filter(
            (v: string): boolean => !["experiments_ever_used", "saved_with_toggled_experiments"].includes(v) && data.value.experiments?.value[v]?.value === 1
        );
        return enabledExperiments.length ? enabledExperiments : false;
    }

    function getAchievementsDisablingRisks(): AchievementsDisablingRisk[] | false {
        // TODO: Add checks for the things that disable achievements.
        const achievementsDisablingRisks: AchievementsDisablingRisk[] = [];
        if (
            // TEST: See what experiments_ever_used and saved_with_toggled_experiments actually do, and if they have any effect on achievements.
            data.value.experiments?.value &&
            Object.keys(data.value.experiments.value).some(
                (v: string): boolean =>
                    !["experiments_ever_used", "saved_with_toggled_experiments"].includes(v) && data.value.experiments?.value[v]?.value === 1
            )
        ) {
            // TEST (Try Actually Getting Achievement): Test achievements with experiments again because there may not have been any enabled ones during the previous test.
            achievementsDisablingRisks.push("experiments");
        }
        if (data.value.Generator?.value === 2) achievementsDisablingRisks.push("flat_world");
        return achievementsDisablingRisks.length ? achievementsDisablingRisks : false;
    }

    // TODO: This needs to check for behavior packs that would cause achievements to be disabled, and maybe check the version too so that any behavior pack triggers a warning on the Minecraft versions that don't support "product_type": "addon".
    // IDEA: Maybe also add a thing to the Packs tab to label behavior packs that disable achievements as such (or maybe only when there is nothing else disabling achievements).
    // async function getAchievementDisablingBehaviorPacks()

    async function enableAchievements(): Promise<boolean> {
        // TODO: Add a behavior packs check, and if a pack is active that will disable achievements, show a warning popup, and maybe add a prompt to disable them (maybe also disable associated resource packs).
        // The settings that will be changed in addition to hasBeenLoadedInCreative (should not include hasBeenLoadedInCreative in this list, this list is purely for the prompt to the user).
        const settingsToChange: string[] = [];
        // TODO: Add handing for weird altered values that still disable achievements, like maybe values of cheatsEnabled higher than 1 (if that disables achievements).
        // TODO: For options that will disable achievements if the world is ever edited (meaning playing it still gives achievements as long as you don't try to edit it in the edit world screen), have a separate list and button for that, and label them as something like "risky options".
        if (data.value.GameType?.value === 1) {
            // Individual players (including the host) being in Creative mode does not disable achievements, only the default game mode being Creative mode causes that.
            // NOTE: Achievements work while a player is set to Creative mode as long as the default game mode is not Creative mode.
            // IDEA: Allow the user to select a game mode to change it to.
            settingsToChange.push("Default game mode (GameType): 1 (Creative) -> 0 (Survival)");
        }
        // REVIEW: The game seems to ignore this, other that setting it to the same value as commandsEnabled, see if there is any siituation where it is used, and maybe I should just set it as well when I set commandsEnabled.
        // if (data.value.cheatsEnabled?.value === 1) {
        //     // ~NOTE: This didn't actually disable achievements by playing the world with it, though commandsEnabled and educationFeaturesEnabled did, but the game seems to ignore cheatsEnabled when commandsEnabled is off, and keepInventory didn't work either.
        //     settingsToChange.push("Cheats (cheatsEnabled): 1b (enabled) -> 0b (disabled)");
        // }
        // TEST: See if command blocks still work, or if they only work with non-cheats commands.
        if (data.value.commandsEnabled?.value === 1) {
            settingsToChange.push("Cheats (commandsEnabled): 1b (enabled) -> 0b (disabled)");
        }
        if (data.value.educationFeaturesEnabled?.value === 1) {
            settingsToChange.push("Minecraft Education features (educationFeaturesEnabled): 1b (enabled) -> 0b (disabled)");
        }
        // NOTE: Achievements work with experiments turned on. (in the edit world screen it says achievements are disabled though, it shows both achievementsDisabled and achievementsPermanentlyDisabled as true, and editing a settings and saving that change inside of the edit world screen disables achievements)
        // NOTE: Achievements work with flat worlds. (in the edit world screen it says achievements are disabled though, it shows both achievementsDisabled and achievementsPermanentlyDisabled as true, and editing a settings and saving that change inside of the edit world screen disables achievements)
        // TEST: See if any player having operator will redisable achievements (this host does not do it (it doesn't even do anything unless commandsEnabled is on), but maybe only online players do it).
        // TEST: See if the world being from a template will redisable achievements.
        // TODO (Config): Add an option to disable this prompt.
        if (settingsToChange.length) {
            const result: Electron.MessageBoxReturnValue = await dialog.showMessageBox(getCurrentWindow(), {
                type: "warning",
                title: "Bedrock World Editor",
                message: "One or more settings will need to be changed in order to reenable achievements, proceeding will change them to the following values:",
                detail: settingsToChange.join("\n"),
                buttons: ["Proceed", "Cancel"],
                noLink: true,
            });
            if (result.response === 1) return false;
        }

        if (data.value.hasBeenLoadedInCreative?.value === 1) {
            data.value.hasBeenLoadedInCreative.value = 0;
            markTabAsModified();
        }
        if (data.value.GameType?.value === 1) {
            data.value.GameType.value = 0;
            markTabAsModified();
        }
        // if (data.value.cheatsEnabled?.value === 1) {
        //     data.value.cheatsEnabled.value = 0;
        //     markTabAsModified();
        // }
        if (data.value.commandsEnabled?.value === 1) {
            data.value.commandsEnabled.value = 0;
            markTabAsModified();
        }
        if (data.value.educationFeaturesEnabled?.value === 1) {
            data.value.educationFeaturesEnabled.value = 0;
            markTabAsModified();
        }

        return true;
    }
    async function removeAchievementsDisablingRisks(): Promise<boolean> {
        const settingsToChange: string[] = [];
        let generatorTypeConversionTarget = 1;
        // TODO (Config): Add options to disable the critical change warning prompts, or maybe per prompt.
        // TODO: Add handing for weird altered values that still risk disabling achievements upon editing the world in the Minecraft edit world screen.
        if (data.value.Generator?.value === 2) {
            // IDEA: Allow the user to select a generator type to change it to.
            const result: Electron.MessageBoxReturnValue = await dialog.showMessageBox(getCurrentWindow(), {
                type: "warning",
                title: "Bedrock World Editor",
                message: "This will change the world from a flat world to a regular infinite world! Are you sure you want to proceed?",
                detail: "This will cause all new chunks to generate with regular terrain instead of flat world terrain! Do not do this if you want this world to stay a flat world!\nIf you would like new chunks to generate as void instead of regular terrain, you can select the Convert to Void World Instead option below.",
                buttons: ["Proceed", "Convert to Void World Instead", "Cancel"],
                noLink: true,
            });
            if (result.response === 2) return false;
            if (result.response === 1) generatorTypeConversionTarget = 5;
            settingsToChange.push(
                `World generator type (Generator): 2 (Flat) -> ${generatorTypeConversionTarget} (${
                    generatorTypeConversionTarget === 1 ? "Infinite"
                    : generatorTypeConversionTarget === 5 ? "Void"
                    : `ERROR: Missing handler for generator type: ${generatorTypeConversionTarget}`
                })`
            );
        }
        const enabledExperiments = getEnabledExperiments();
        if (enabledExperiments) {
            // IDEA: Allow the user to select a generator type to change it to.
            const result: Electron.MessageBoxReturnValue = await dialog.showMessageBox(getCurrentWindow(), {
                type: "warning",
                title: "Bedrock World Editor",
                message: "This will disable all experimental toggles on the world! Are you sure you want to proceed?",
                detail: "This may break things in your world! If you care about this world, make sure you know the side-effects of disabling each of these experiments and have a backup of the world before you do this!",
                buttons: ["Proceed", "Cancel"],
                noLink: true,
            });
            if (result.response === 1) return false;
            // REVIEW: Decide if this should actually change the options that cause the world to display as experimental (experiments_ever_used and saved_with_toggled_experiments), since they don't appear to risk achievements (make sure to uncomment the code that actually sets the value too if this code is uncommented).
            // if (data.value.experiments?.value.experiments_ever_used?.value === 1) {
            //     settingsToChange.push("Experiments ever used (experiments.experiments_ever_used): 1 (true) -> 0 (false)");
            // }
            // if (data.value.experiments?.value.saved_with_toggled_experiments?.value === 1) {
            //     settingsToChange.push("Saved with toggled experiments (experiments.saved_with_toggled_experiments): 1 (true) -> 0 (false)");
            // }
            for (const experiment of enabledExperiments) {
                // IDEA: Add experiment name translations, maybe using the vanilla lang files.
                settingsToChange.push(`${experiment} experiment (experiments.${experiment}): 1 (enabled) -> 0 (disabled)`);
            }
        }
        // TODO (Config): Add an option to disable this prompt.
        if (settingsToChange.length) {
            const result: Electron.MessageBoxReturnValue = await dialog.showMessageBox(getCurrentWindow(), {
                type: "warning",
                title: "Bedrock World Editor",
                message:
                    "One or more settings will need to be changed in order to remove all achievements disabling risks, proceeding will change them to the following values:",
                detail: settingsToChange.join("\n"),
                buttons: ["Proceed", "Cancel"],
                noLink: true,
            });
            if (result.response === 1) return false;
        }

        if (data.value.Generator?.value === 2) {
            data.value.Generator.value = generatorTypeConversionTarget;
            markTabAsModified();
        }
        if (enabledExperiments && data.value.experiments?.value) {
            // if (data.value.experiments.value.experiments_ever_used?.value === 1) {
            //     data.value.experiments.value.experiments_ever_used.value = 0;
            // }
            // if (data.value.experiments.value.saved_with_toggled_experiments?.value === 1) {
            //     data.value.experiments.value.saved_with_toggled_experiments.value = 0;
            // }
            for (const experiment of enabledExperiments) {
                if (data.value.experiments.value[experiment]?.value !== 1) continue;
                data.value.experiments.value[experiment].value = 0;
            }
            markTabAsModified();
        }

        return true;
    }
    // TEMP: This will likely need to allow an additional parent tab type in the future when .mcworld/.zip support is added.
    const parentTabCanHaveAdditionalOptions = props.tab.parentTab.type === "world";
    const tabHasAdditionalOptions = props.tab.specialTabID === "world-settings";
    let achievementsDisabled: AchievementsDisabledReason[] | false = checkAchievementsDisabled();
    let achievementsDisablingRisk: AchievementsDisablingRisk[] | false = getAchievementsDisablingRisks();
    function AchievementsDisabledReasonsList(): JSX.Element {
        if (!achievementsDisabled) return <></>;
        return (
            <>
                {achievementsDisabled.map((reason: AchievementsDisabledReason): JSX.Element => {
                    switch (reason) {
                        case "hasBeenLoadedInCreative":
                            return <li>The world has been loaded with achievements disabled.</li>;
                        case "creativeMode":
                            return <li>The world's default game mode is set to Creative mode.</li>;
                        case "commandsEnabled":
                            return <li>Commands (cheats) are enabled.</li>;
                        case "educationFeaturesEnabled":
                            return <li>Minecraft Education features are enabled.</li>;
                        case "behavior_pack_missing_product_type":
                            return <li>One or more behavior packs are disabling achievements.</li>;
                        // TODO: Make this show a list of which behavior packs are the issue.
                        // return (
                        //     <li>
                        //         The following behavior packs are disabling achievements:
                        //         <ul>{getAchievementDisablingBehaviorPacks.map()}</ul>
                        //     </li>
                        // );
                        default:
                            return <li style={{ color: "red" }}>ERROR: Missing handler for achievements disabled reason: {reason}</li>;
                    }
                })}
            </>
        );
    }
    function AchievementsDisablingRisksList(): JSX.Element {
        if (!achievementsDisablingRisk) return <></>;
        return (
            <>
                {achievementsDisablingRisk.map((risk: AchievementsDisablingRisk): JSX.Element => {
                    switch (risk) {
                        case "experiments": {
                            const enabledExperiments = getEnabledExperiments();
                            return (
                                <li>
                                    One or more experimental toggles are enabled:
                                    <ul>
                                        {enabledExperiments ?
                                            enabledExperiments.map((experiment) => <li>{experiment}</li>)
                                        :   <li style={{ color: "red" }}>ERROR: No enabled experiments found.</li>}
                                    </ul>
                                </li>
                            );
                        }
                        case "flat_world":
                            return <li>The world is a flat world.</li>;
                        default:
                            return <li style={{ color: "red" }}>ERROR: Missing handler for achievements disabling risk: {risk}</li>;
                    }
                })}
            </>
        );
    }
    return (
        <div style={{ display: "flex", height: "-webkit-fill-available", flexDirection: "column" }} ref={mergeRefs(containerRef, props.containerRef)}>
            <ControlledMenu
                anchorPoint={WorldSettingsEditorThumbnailContextMenu_anchorPoint}
                state={WorldSettingsEditorThumbnailContextMenu_isOpen ? "open" : "closed"}
                direction="right"
                onClose={(): void => void WorldSettingsEditorThumbnailContextMenu_setOpen(false)}
            >
                {/* TEST (Important): See if world_icon.jpeg supports more than just JPEG (it likely still needs to use the .jpeg file extension though) (ex. PNG, GIF, WEBP, and JPEGXL) */}
                <MenuItem
                    onClick={async (): Promise<void> => {
                        // TODO
                        // const result: SaveDialogReturnValue = await dialog.showSaveDialog({
                        //     buttonLabel: "Save",
                        //     defaultPath: path.join(app.getPath("downloads"), `map_${toLong(data.value.mapId.value)}.png`),
                        //     properties: ["showHiddenFiles", "showOverwriteConfirmation", "treatPackageAsDirectory"],
                        //     title: "Save Map Image",
                        //     message: "Select a location to save the map image.",
                        //     filters: [
                        //         { name: "PNG (Recommended)", extensions: ["png"] },
                        //         { name: "JPEG", extensions: ["jpg", "jpeg"] },
                        //         { name: "WEBP", extensions: ["webp"] },
                        //     ],
                        // });
                        // if (result.canceled) return;
                        // const mimeType: string | false = mime.lookup(result.filePath);
                        // if (!mimeType) {
                        //     return void dialog.showErrorBox("Unsupported Image Type", `Unsupported image type: ${mimeType || path.extname(result.filePath)}`);
                        // }
                        // const image: Blob | null = await new Promise((resolve: BlobCallback): void => void thumbnailRef.current!.toBlob(resolve, mimeType));
                        // if (!image) return void dialog.showErrorBox("Failed to Save Image", "An error occurred while saving the image.");
                        // if (image.type !== mimeType) return void dialog.showErrorBox("Unsupported Image Type", `Unsupported image type: ${mimeType}`);
                        // void writeFile(result.filePath, Buffer.from(await image.arrayBuffer())); // ~TODO: Add an error message if this fails.
                    }}
                >
                    Save Image
                </MenuItem>
                {!props.readonly && (
                    <>
                        <MenuItem
                            onClick={async (): Promise<void> => {
                                // TODO
                                // const result: string[] | undefined = dialog.showOpenDialogSync({
                                //     buttonLabel: "Replace",
                                //     // ~TODO: Add support for other image types.
                                //     filters: [{ name: "Image", extensions: ["png", "jpg", "jpeg", "webp"] }],
                                //     properties: ["openFile", "treatPackageAsDirectory", "showHiddenFiles"],
                                //     message: "Select an image to replace this map.",
                                //     title: "Replace Map Image",
                                // });
                                // if (!result?.[0]) return;
                                // const image: string = `data:${mime.lookup(result[0].split(".").at(-1)!)};base64,${readFileSync(result[0], "base64")}`;
                                // const imageElement = new Image();
                                // imageElement.src = image;
                                // await new Promise((resolve): void => void (imageElement.onload = resolve));
                                // const context: CanvasRenderingContext2D = thumbnailRef.current!.getContext("2d")!;
                                // context.clearRect(0, 0, 128, 128);
                                // context.imageSmoothingEnabled = true;
                                // context.drawImage(imageElement, 0, 0, 128, 128);
                                // // ~TODO: Make this convert the bytes from unsigned bytes to signed bytes.
                                // data.value.colors.value = Array.from(context.getImageData(0, 0, 128, 128).data).map(
                                //     (value: number): number => (value << 24) >> 24
                                // );
                                // markTabAsModified();
                                // refreshData();
                            }}
                        >
                            Replace Image
                        </MenuItem>
                        {/* <MenuItem
                            onClick={async (): Promise<void> => {
                                const result: string[] | undefined = dialog.showOpenDialogSync({
                                    buttonLabel: "Replace",
                                    // TODO: Add support for other image types.
                                    filters: [{ name: "Image", extensions: ["png", "jpg", "jpeg", "webp"] }],
                                    properties: ["openFile", "treatPackageAsDirectory", "showHiddenFiles"],
                                    message: "Select an image to replace this map.",
                                    title: "Replace Map Image",
                                });
                                if (!result?.[0]) return;
                                const image: string = `data:${mime.lookup(result[0].split(".").at(-1)!)};base64,${readFileSync(result[0], "base64")}`;
                                const imageElement = new Image();
                                imageElement.src = image;
                                await new Promise((resolve): void => void (imageElement.onload = resolve));
                                const context: ThumbnailRenderingContext2D = thumbnailRef.current!.getContext("2d")!;
                                context.clearRect(0, 0, 128, 128);
                                context.imageSmoothingEnabled = false;
                                context.drawImage(imageElement, 0, 0, 128, 128);
                                // TODO: Make this convert the bytes from unsigned bytes to signed bytes.
                                data.value.colors.value = Array.from(context.getImageData(0, 0, 128, 128).data).map(
                                    (value: number): number => (value << 24) >> 24
                                );
                                markTabAsModified();
                                refreshData();
                            }}
                        >
                            Replace Image (Pixelated)
                        </MenuItem>
                        <MenuItem
                            onClick={async (): Promise<void> => {
                                const result: string[] | undefined = dialog.showOpenDialogSync({
                                    buttonLabel: "Overlay",
                                    // TODO: Add support for other image types.
                                    filters: [{ name: "Image", extensions: ["png", "jpg", "jpeg", "webp"] }],
                                    properties: ["openFile", "treatPackageAsDirectory", "showHiddenFiles"],
                                    message: "Select an image to overlay on top of this map.",
                                    title: "Overlay Map Image",
                                });
                                if (!result?.[0]) return;
                                const image: string = `data:${mime.lookup(result[0].split(".").at(-1)!)};base64,${readFileSync(result[0], "base64")}`;
                                const imageElement = new Image();
                                imageElement.src = image;
                                await new Promise((resolve): void => void (imageElement.onload = resolve));
                                const context: ThumbnailRenderingContext2D = thumbnailRef.current!.getContext("2d")!;
                                context.imageSmoothingEnabled = true;
                                context.drawImage(imageElement, 0, 0, 128, 128);
                                // TODO: Make this convert the bytes from unsigned bytes to signed bytes.
                                data.value.colors.value = Array.from(context.getImageData(0, 0, 128, 128).data).map(
                                    (value: number): number => (value << 24) >> 24
                                );
                                markTabAsModified();
                                refreshData();
                            }}
                        >
                            Overlay Image
                        </MenuItem>
                        <MenuItem
                            onClick={async (): Promise<void> => {
                                const result: string[] | undefined = dialog.showOpenDialogSync({
                                    buttonLabel: "Overlay",
                                    // TODO: Add support for other image types.
                                    filters: [{ name: "Image", extensions: ["png", "jpg", "jpeg", "webp"] }],
                                    properties: ["openFile", "treatPackageAsDirectory", "showHiddenFiles"],
                                    message: "Select an image to overlay on top of this map.",
                                    title: "Overlay Map Image",
                                });
                                if (!result?.[0]) return;
                                const image: string = `data:${mime.lookup(result[0].split(".").at(-1)!)};base64,${readFileSync(result[0], "base64")}`;
                                const imageElement = new Image();
                                imageElement.src = image;
                                await new Promise((resolve): void => void (imageElement.onload = resolve));
                                const context: ThumbnailRenderingContext2D = thumbnailRef.current!.getContext("2d")!;
                                context.imageSmoothingEnabled = false;
                                context.drawImage(imageElement, 0, 0, 128, 128);
                                // TODO: Make this convert the bytes from unsigned bytes to signed bytes.
                                data.value.colors.value = Array.from(context.getImageData(0, 0, 128, 128).data).map(
                                    (value: number): number => (value << 24) >> 24
                                );
                                markTabAsModified();
                                refreshData();
                            }}
                        >
                            Overlay Image (Pixelated)
                        </MenuItem> */}
                    </>
                )}
            </ControlledMenu>
            {/* <div style={{ maxHeight: "round(down, 100%, 128px)", display: "flex", justifyContent: "center", aspectRatio: "1 / 1" }}>
                <thumbnail
                    width={128}
                    height={128}
                    class="map-renderer-thumbnail piximg"
                    style="max-width: round(down, 100%, 128px); max-height: round(down, 100%, 128px);"
                    ref={mergeRefs(thumbnailRef, props.thumbnailRef)}
                    onContextMenu={(event: TargetedMouseEvent<HTMLThumbnailElement>): void => void onThumbnailRightClick(event)}
                />
            </div> */}
            {/* NOTE: When the specialTabID is "world-settings", that is a special tab type which is not the same as opening level.dat from the View Files tab.
            The special tab type shows additional in this view mode that modify things outside of level.dat (such as the world thumbnail).
            When something like level.dat, level.dat_old, or level.dat_new is opened from the View files tab,
            this view mode will only show options that only modify the specific file that is open in that sub-tab. */}

            <div style={{ marginLeft: "1em" }}>
                <h2 class="nsel">Achievements</h2>
                <p style={{ color: achievementsDisabled ? "#FF5454" : "#54FF54" }} ref={achievementsStatusRef}>
                    {/* TODO: When eduOffer is 1, this should show a message about this being and Educaiton Edition world and Education Edition not supporting achievements. */}
                    Achievements are currently {achievementsDisabled ? "disabled" : "enabled"}
                    {/* TEMP: Once behavior pack checks are added, this should only show the file name when not accessing through the World Settings left sidebar tab (in which case there is no behavior pack check either). */}
                    {props.tab.target.type === "File" ?
                        ` in ${props.tab.target.path === "" ? path.basename(props.tab.parentTab.path) : props.tab.target.path}`
                    :   ` (ERROR: UNEXPECTED TARGET TYPE: ${props.tab.target.type})`}
                    .
                </p>
                <div hidden={!achievementsDisabled} ref={achievementsDisabledReasonsContainerRef}>
                    <p>Achievements are disabled because:</p>
                    <ul ref={achievementsDisabledReasonsRef}>
                        <AchievementsDisabledReasonsList />
                    </ul>
                </div>
                <button
                    type="button"
                    title="" // TODO
                    class="genericRoundButton"
                    onClick={async (event: TargetedMouseEvent<HTMLButtonElement>): Promise<void> => {
                        event.preventDefault();
                        const currentTarget: HTMLButtonElement = event.currentTarget;
                        if (currentTarget.disabled) return;
                        currentTarget.blur();
                        currentTarget.disabled = true;
                        setStatusLabel: {
                            const statusLabelElement: HTMLSpanElement | null = currentTarget.querySelector("span");
                            if (!statusLabelElement) {
                                console.warn("Status label element is missing.");
                                break setStatusLabel;
                            }
                            statusLabelElement.style.color = "#447FFF";
                            statusLabelElement.textContent = "Enabling achievements...";
                        }
                        let enableResult: boolean | null = null;
                        try {
                            enableResult = await enableAchievements();
                            achievementsDisabled = checkAchievementsDisabled();
                        } catch (e) {
                            reportError(e);
                        } finally {
                            if (!achievementsDisabled) currentTarget.hidden = true;
                            currentTarget.disabled = false;
                            // enableResult will be false if the user canceled the operation.
                            if (enableResult !== false) {
                                if (achievementsDisabled) {
                                    if (achievementsStatusRef.current) {
                                        achievementsStatusRef.current.style.color = "#FF5454";
                                        // TEMP: Once behavior pack checks are added, this should only show the file name when not accessing through the World Settings left sidebar tab (in which case there is no behavior pack check either).
                                        achievementsStatusRef.current.textContent = `Achievements are currently disabled${
                                            props.tab.target.type === "File" ?
                                                ` in ${props.tab.target.path === "" ? path.basename(props.tab.parentTab.path) : props.tab.target.path}`
                                            :   ` (ERROR: UNEXPECTED TARGET TYPE: ${props.tab.target.type})`
                                        }.`;
                                    }
                                    setStatusLabel: {
                                        const statusLabelElement: HTMLSpanElement | null = currentTarget.querySelector("span");
                                        if (!statusLabelElement) {
                                            console.warn("Status label element is missing.");
                                            break setStatusLabel;
                                        }
                                        statusLabelElement.style.color = "#FF6A00";
                                        statusLabelElement.textContent = "ERROR: Achievements Not Enabled";
                                    }
                                } else {
                                    if (achievementsDisablingRisk) {
                                        if (achievementsDisablingRisksContainerRef.current) achievementsDisablingRisksContainerRef.current.hidden = false;
                                    }
                                    if (achievementsStatusRef.current) {
                                        achievementsStatusRef.current.style.color = "#54FF54";
                                        // TEMP: Once behavior pack checks are added, this should only show the file name when not accessing through the World Settings left sidebar tab (in which case there is no behavior pack check either).
                                        achievementsStatusRef.current.textContent = `Achievements are currently enabled${
                                            props.tab.target.type === "File" ?
                                                ` in ${props.tab.target.path === "" ? path.basename(props.tab.parentTab.path) : props.tab.target.path}`
                                            :   ` (ERROR: UNEXPECTED TARGET TYPE: ${props.tab.target.type})`
                                        }.`;
                                    }
                                    setStatusLabel: {
                                        const statusLabelElement: HTMLSpanElement | null = currentTarget.querySelector("span");
                                        if (!statusLabelElement) {
                                            console.warn("Status label element is missing.");
                                            break setStatusLabel;
                                        }
                                        statusLabelElement.style.color = "#54FF54";
                                        statusLabelElement.textContent = "Achievements Enabled";
                                    }
                                }
                                if (achievementsDisabledReasonsRef.current) render(null, achievementsDisabledReasonsRef.current);
                                if (achievementsDisabled && achievementsDisabledReasonsRef.current) {
                                    render(<AchievementsDisabledReasonsList />, achievementsDisabledReasonsRef.current);
                                }
                                if (achievementsDisabledReasonsContainerRef.current) {
                                    achievementsDisabledReasonsContainerRef.current.hidden = !achievementsDisabled;
                                }
                            } else {
                                setStatusLabel: {
                                    const statusLabelElement: HTMLSpanElement | null = currentTarget.querySelector("span");
                                    if (!statusLabelElement) {
                                        console.warn("Status label element is missing.");
                                        break setStatusLabel;
                                    }
                                    statusLabelElement.style.color = "#FFAA00";
                                    statusLabelElement.textContent = "Reenable Achievements";
                                }
                            }
                        }
                    }}
                    disabled={props.tab.readonly}
                    hidden={!achievementsDisabled}
                >
                    <span style={{ color: "#FFAA00" }}>Reenable Achievements</span>
                    {/* TEMP: Once behavior pack checks are added, this should only show the file name when not accessing through the World Settings left sidebar tab (in which case there is no behavior pack check either). */}
                    {props.tab.target.type === "File" ?
                        ` (${props.tab.target.path === "" ? path.basename(props.tab.parentTab.path) : props.tab.target.path})`
                    :   ` (ERROR: UNEXPECTED TARGET TYPE: ${props.tab.target.type})`}
                </button>
                <div hidden={!!achievementsDisabled || !achievementsDisablingRisk} ref={achievementsDisablingRisksContainerRef}>
                    <hr />
                    <p style={{ color: "#FFFF54" }}>There are one or more risks of achievements being disabled.</p>
                    <p>
                        NOTE: Achievements will still work, even with these on. These will only cause achievements to be disabled if you go to edit the world in
                        the Minecraft edit world screen, change an option, and then save those changes. As long as you don't do that then achievements will stay
                        enabled.
                        <br />
                        If you want to be able to edit settings in the Minecraft edit world screen without achievements getting disabled, you can click the
                        button below this list to remove the listed risks:
                    </p>
                    <ul ref={achievementsDisablingRisksRef}>
                        <AchievementsDisablingRisksList />
                    </ul>
                    <button
                        type="button"
                        title="" // TODO
                        class="genericRoundButton"
                        onClick={async (event: TargetedMouseEvent<HTMLButtonElement>): Promise<void> => {
                            event.preventDefault();
                            const currentTarget: HTMLButtonElement = event.currentTarget;
                            if (currentTarget.disabled) return;
                            currentTarget.blur();
                            currentTarget.disabled = true;
                            setStatusLabel: {
                                const statusLabelElement: HTMLSpanElement | null = currentTarget.querySelector("span");
                                if (!statusLabelElement) {
                                    console.warn("Status label element is missing.");
                                    break setStatusLabel;
                                }
                                statusLabelElement.style.color = "#447FFF";
                                statusLabelElement.textContent = "Removing achievements disabling risks...";
                            }
                            let enableResult: boolean | null = null;
                            try {
                                enableResult = await removeAchievementsDisablingRisks();
                                achievementsDisablingRisk = getAchievementsDisablingRisks();
                            } catch (e) {
                                reportError(e);
                            } finally {
                                currentTarget.disabled = false;
                                if (enableResult !== false) {
                                    if (achievementsDisablingRisk) {
                                        setStatusLabel: {
                                            const statusLabelElement: HTMLSpanElement | null = currentTarget.querySelector("span");
                                            if (!statusLabelElement) {
                                                console.warn("Status label element is missing.");
                                                break setStatusLabel;
                                            }
                                            statusLabelElement.style.color = "#FF6A00";
                                            statusLabelElement.textContent = "ERROR: Achievements Disabling Risks Not Removed";
                                        }
                                    } else {
                                        setStatusLabel: {
                                            const statusLabelElement: HTMLSpanElement | null = currentTarget.querySelector("span");
                                            if (!statusLabelElement) {
                                                console.warn("Status label element is missing.");
                                                break setStatusLabel;
                                            }
                                            statusLabelElement.style.color = "#54FF54";
                                            statusLabelElement.textContent = "Achievements Disabling Risks Removed";
                                        }
                                    }
                                    if (achievementsDisablingRisksRef.current) render(null, achievementsDisablingRisksRef.current);
                                    if (achievementsDisablingRisk && achievementsDisablingRisksRef.current) {
                                        render(<AchievementsDisablingRisksList />, achievementsDisablingRisksRef.current);
                                    }
                                    if (achievementsDisablingRisksContainerRef.current) {
                                        achievementsDisablingRisksContainerRef.current.hidden = !achievementsDisablingRisk;
                                    }
                                } else {
                                    setStatusLabel: {
                                        const statusLabelElement: HTMLSpanElement | null = currentTarget.querySelector("span");
                                        if (!statusLabelElement) {
                                            console.warn("Status label element is missing.");
                                            break setStatusLabel;
                                        }
                                        statusLabelElement.style.color = "#FFAA00";
                                        statusLabelElement.textContent = "Remove Achievements Disabling Risks";
                                    }
                                }
                            }
                        }}
                        disabled={props.tab.readonly}
                    >
                        <span style={{ color: "#FFAA00" }}>Remove Achievements Disabling Risks</span>
                        {!tabHasAdditionalOptions &&
                            (props.tab.target.type === "File" ?
                                ` (${props.tab.target.path === "" ? path.basename(props.tab.parentTab.path) : props.tab.target.path})`
                            :   ` (ERROR: UNEXPECTED TARGET TYPE: ${props.tab.target.type})`)}
                    </button>
                </div>
            </div>

            {/* TODO (Very Important): Use eduOffer to show if it is an Education Edition world (also see if all worlds created in Education Edition have that, and it so label it as an Education Edition only world instead, also see what happens if I try to open a world with eduOffer set to 1 in Pocket Edition, Bedrock Edition, or China Edition), and have an option to convert it to a Bedrock world, also see if China Edition worlds can be detected too. */}

            {/* TODO (Important): Add a button to revive all Hardcore mode players, and one to mark the world as no one dying in hardcore mode, and maybe add buttons to the widget bar of Player tabs to revive individual players (that only show up when the player has died in Hardcore mode). */}

            {/* TODO (Important): Add a button to remove the label on the world that says a player has died in it, or whichever one makes the hardcore mode icon gray. */}

            {/* TODO (Important): Add options for many world settings. */}
            
            {/* TODO (Very Important): Add options for changing the world name and thumnail(s) (including the screenshot thumbnail (screenshot_icon_0.jpeg)). */}

            {parentTabCanHaveAdditionalOptions && !tabHasAdditionalOptions && (
                <Notice
                    title="Some Options Hidden"
                    subtitle="Only options that directly modify the file open in this sub-tab are shown."
                    detail="To see additional options, select World Settings from the left sidebar."
                    image="no_showcaseable"
                />
            )}
        </div>
    );
}
