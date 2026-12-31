import type { JSX, RefObject, TargetedEvent } from "preact";
import _React, { hydrate, render, useEffect, useRef } from "preact/compat";
import UnderConstruction from "../components/UnderConstruction";
import { createObservable, type Observable } from "../../src/utils/miscUtils";
import Notice from "../components/Notice";
import type { OpenDialogReturnValue } from "electron";
import { dialog } from "@electron/remote";
import CollapsibleSection from "../components/CollapsibleSection";
import { existsSync, readdirSync, statSync, type Dirent } from "node:fs";
import path from "node:path";
import { LoadingScreenContents, WorldSelector } from "../app";
import { APP_DATA_FOLDER_PATH } from "../../src/utils/URLs";
import { readFile } from "node:fs/promises";
import { normalizePath } from "../../src/utils/pathUtils";

/**
 * A settings tab for the {@link SettingsPage | settings page}.
 */
type SettingsTab = "general" | "video" | "audio" | "hidden_worlds" | "integrations" | "advanced" | "debug";

let settingsLeftSidebarVisible: boolean = true;

/**
 * Set the visibility of the left sidebar.
 *
 * @param value The new visibility of the left sidebar. If not specified, it will be toggled.
 */
export function setMobileSettingsLeftSidebarVisibility(value?: boolean): void {
    settingsLeftSidebarVisible = value ?? !settingsLeftSidebarVisible;
    if (settingsLeftSidebarVisible) $("#settings_left_sidebar").addClass("active-nav");
    else $("#settings_left_sidebar").removeClass("active-nav");
}

/**
 * The settings page.
 *
 * @returns The JSX element.
 */
export default function SettingsPage(): JSX.Element {
    const containerRef: RefObject<HTMLElement> = useRef(null);
    const selectedTab: Observable<SettingsTab> = createObservable<SettingsTab>("general");
    useEffect((): (() => void) => {
        return (): void => {
            if (containerRef.current) render(null, containerRef.current);
        };
    });
    selectedTab.observe((): void => {
        if (containerRef.current === null) return;
        render(null, containerRef.current);
        render(<SettingsTabRenderer selectedTab={selectedTab.get()} />, containerRef.current);
    });
    return (
        <div style="width: -webkit-fill-available; height: 0; flex: 1; display: flex; flex-direction: row;">
            <SettingsLeftSidebar selectedTab={selectedTab} />
            <main style="width: -webkit-fill-available; height: -webkit-fill-available; overflow: auto; flex: 1;" id="main" ref={containerRef}>
                <SettingsTabRenderer selectedTab={selectedTab.get()} />
            </main>
        </div>
    );
}

/**
 * Props for the {@link SettingsTabRenderer} component.
 */
interface SettingsTabRendererProps {
    selectedTab: SettingsTab;
}

/**
 * Renders the current settings tab.
 *
 * @param props The props for the component.
 * @returns The JSX element.
 */
function SettingsTabRenderer(props: SettingsTabRendererProps): JSX.Element {
    function textBoxOnInputValidationHandler(event: TargetedEvent<HTMLInputElement, Event>): void {
        if (!event.currentTarget.reportValidity()) event.currentTarget.style.outline = "1px solid red";
        else event.currentTarget.style.outline = "";
    }
    function createDOMInputOnChangeHandlerRef(callback: (event: Event) => void): (element: HTMLInputElement | null) => void {
        return (element: HTMLInputElement | null): void => {
            if (!element || element.dataset.hasOnChangeAttached) return;
            element.dataset.hasOnChangeAttached = "true";
            element.addEventListener("change", callback);
        };
    }
    switch (props.selectedTab) {
        case "general":
            return (
                <div
                    class="fix-scroll-lag"
                    style="width: -webkit-fill-available; height: -webkit-fill-available; padding: 10px; display: flex; flex-direction: column; overflow: auto;"
                >
                    {(process.platform === "darwin" || process.platform === "win32") && (
                        <>
                            <label
                                for="settings_general_autoUpdateEnabled"
                                class="nsel ndrg"
                                title="Whether or not to try to automatically update the app when a new version is available. Currently only supported on Windows and macOS."
                            >
                                <input
                                    id="settings_general_autoUpdateEnabled"
                                    type="checkbox"
                                    checked={config.autoUpdateEnabled}
                                    onChange={(event: TargetedEvent<HTMLInputElement, Event>): void => {
                                        config.autoUpdateEnabled = event.currentTarget.checked;
                                    }}
                                />
                                Automatic Updates (Requires Restart)
                            </label>
                            <br class="nsel ndrg" />
                        </>
                    )}
                    <label for="settings_general_disableFrameRateLimit" class="nsel ndrg" title="Whether or not to disable the 60 FPS frame rate limit.">
                        <input
                            id="settings_general_disableFrameRateLimit"
                            type="checkbox"
                            checked={config.disableFrameRateLimit}
                            onChange={(event: TargetedEvent<HTMLInputElement, Event>): void => {
                                config.disableFrameRateLimit = event.currentTarget.checked;
                            }}
                        />
                        Disable Frame Rate Limit (Requires Restart)
                    </label>
                    <br class="nsel ndrg" />
                    <label
                        for="settings_general_showWorldStorageVersionsOnWorldList"
                        class="nsel ndrg"
                        title="Whether or not to show the level.dat StorageVersion of worlds on the world selector list on the main menu."
                    >
                        <input
                            id="settings_general_showWorldStorageVersionsOnWorldList"
                            type="checkbox"
                            checked={config.showWorldStorageVersionsOnWorldList}
                            onChange={(event: TargetedEvent<HTMLInputElement, Event>): void => {
                                config.showWorldStorageVersionsOnWorldList = event.currentTarget.checked;
                            }}
                        />
                        Show World Storage Versions on World List
                    </label>
                    <br class="nsel ndrg" />
                    <label
                        for="settings_general_showWorldSizesOnWorldList"
                        class="nsel ndrg"
                        title="Whether or not to show the world sizes on the world selector list on the main menu.

This may slow down the loading of the world selector list and increase disk usage while it is loading."
                    >
                        <input
                            id="settings_general_showWorldSizesOnWorldList"
                            type="checkbox"
                            checked={config.showWorldSizesOnWorldList}
                            onChange={(event: TargetedEvent<HTMLInputElement, Event>): void => {
                                config.showWorldSizesOnWorldList = event.currentTarget.checked;
                            }}
                        />
                        Show World Sizes on World List
                    </label>
                    <br class="nsel ndrg" />
                    <label for="settings_general_fileSizeUnits" class="nsel ndrg">
                        File Size Units
                    </label>
                    <select
                        id="settings_general_fileSizeUnits"
                        class="nsel ndrg"
                        onChange={(event: TargetedEvent<HTMLSelectElement, Event>): void => {
                            config.fileSizeUnits = event.currentTarget.value as typeof config.fileSizeUnits;
                        }}
                    >
                        <option value="binary" selected={config.fileSizeUnits === "binary"}>
                            Binary (KiB, MiB, GiB, etc.)
                        </option>
                        <option value="metric" selected={config.fileSizeUnits === "metric"}>
                            Metric (kB, MB, GB, etc.)
                        </option>
                    </select>
                    {process.platform === "darwin" && (
                        <>
                            <br class="nsel ndrg" />
                            <label
                                for="settings_general_quitOnCloseAllWindows"
                                class="nsel ndrg"
                                title="Whether to quit the application when all windows are closed. (Darwin (macOS) only)"
                            >
                                <input
                                    id="settings_general_quitOnCloseAllWindows"
                                    type="checkbox"
                                    checked={config.quitOnCloseAllWindows}
                                    onChange={(event: TargetedEvent<HTMLInputElement, Event>): void => {
                                        config.quitOnCloseAllWindows = event.currentTarget.checked;
                                    }}
                                />
                                Quit When All Windows Are Closed
                            </label>
                        </>
                    )}
                    <br class="nsel ndrg" />
                    <label class="nsel ndrg">Minecraft Data Folders</label>
                    <CollapsibleSection title="Help">
                        <p>The Minecraft data folders, should be globs.</p>
                        <p>
                            These are folders that will directly contain a <code>minecraftWorlds</code> or <code>worlds</code> folder containing all your
                            Minecraft world folders.
                        </p>
                        <p>These are shown on the start screen.</p>
                        <p>Globs containing symlinks are fully supported.</p>
                        <br />
                        <p>These globs support several environment variables.</p>
                        <p>The following variables are supported:</p>
                        <code>%appdata%</code> - This corresponds to the <code>APPDATA</code> environment variable. This leads to your{" "}
                        <code>AppData/Roaming</code> folder on Windows (ex. <code>C:\Users\USERNAME\AppData\Roaming</code>).
                        <br />
                        <code>Home/</code> (Case sensitive) - This must be placed at the start of the glob to be used. This corresponds to the <code>HOME</code>{" "}
                        environment variable. This leads to your user folder on Windows, Linux, and macOS.
                        <br />
                        <code>%userprofile%</code> - This corresponds to the <code>USERPROFILE</code> environment variable. This leads to your user folder on
                        Windows.
                        <br />
                        <code>%programdata%</code> - This corresponds to the <code>ProgramData</code> environment variable. This leads to your{" "}
                        <code>ProgramData</code> folder on Windows (ex. <code>C:\ProgramData</code>).
                        <br />
                        <code>%programfiles%</code> - This corresponds to the <code>ProgramFiles</code> environment variable. This leads to your{" "}
                        <code>Program Files</code> folder on Windows (ex. <code>C:\Program Files</code>).
                        <br />
                        <code>%localappdata%</code> - This corresponds to the <code>LOCALAPPDATA</code> environment variable. This leads to your{" "}
                        <code>AppData/Local</code> folder on Windows (ex. <code>C:\Users\USERNAME\AppData\Local</code>).
                        <br />
                        <code>%temp%</code> - This corresponds to the <code>TEMP</code> environment variable. This leads to your <code>Temp</code> folder on
                        Windows (ex. <code>C:\Users\USERNAME\AppData\Local\Temp</code>).
                        <br />
                        <code>%tmp%</code> - This corresponds to the <code>TMP</code> environment variable. This leads to your <code>Temp</code> folder on
                        Windows (ex. <code>C:\Users\USERNAME\AppData\Local\Temp</code>).
                        <br />
                        <code>%tmpdir%</code> - This corresponds to the <code>TMPDIR</code> environment variable. This leads to your temp folder on Linux and
                        macOS (ex. <code>/var/folders/cn/rqmj4cps1_10dkhr6krq0yww0000gn/T/</code>).
                        <br />
                        <code>%public%</code> - This corresponds to the <code>PUBLIC</code> environment variable. This leads to your public folder on Windows
                        (ex. <code>C:\Users\Public</code>).
                        <br />
                        <code>%Home%</code> - This corresponds to the <code>HOME</code> environment variable. This leads to your user folder on Windows, Linux,
                        and macOS.
                        <br />
                        <code>%APP_DATA_FOLDER_PATH%</code> - This corresponds to the app's data folder path (the path where the app stores all of its data,
                        such as configs, temporary world copies, etc.).
                    </CollapsibleSection>
                    <MinecraftWorldFoldersOption
                        configOption="minecraftDataFolders"
                        selectDialogOptions={{
                            buttonLabel: "Add to Minecraft Data Folders",
                            message: "Select a folder to add to the list of Minecraft data folders",
                            title: "Add Minecraft Data Folder",
                        }}
                    />
                    <br class="nsel ndrg" />
                    <label class="nsel ndrg">Isolated Minecraft Data Folders</label>
                    <CollapsibleSection title="Help">
                        <p>The isolated Minecraft data folders, should be globs.</p>
                        <p>
                            These are folders that directly contain all your Minecraft world folders. The app will not be able to access development resource or
                            behavior packs that worlds in these folders are using, only resource and behavior packs that are stored in the worlds files.
                        </p>
                        <p>These are shown on the start screen.</p>
                        <p>Globs containing symlinks are fully supported.</p>
                        <br />
                        <p>These globs support several environment variables.</p>
                        <p>The following variables are supported:</p>
                        <code>%appdata%</code> - This corresponds to the <code>APPDATA</code> environment variable. This leads to your{" "}
                        <code>AppData/Roaming</code> folder on Windows (ex. <code>C:\Users\USERNAME\AppData\Roaming</code>).
                        <br />
                        <code>Home/</code> (Case sensitive) - This must be placed at the start of the glob to be used. This corresponds to the <code>HOME</code>{" "}
                        environment variable. This leads to your user folder on Windows, Linux, and macOS.
                        <br />
                        <code>%userprofile%</code> - This corresponds to the <code>USERPROFILE</code> environment variable. This leads to your user folder on
                        Windows.
                        <br />
                        <code>%programdata%</code> - This corresponds to the <code>ProgramData</code> environment variable. This leads to your{" "}
                        <code>ProgramData</code> folder on Windows (ex. <code>C:\ProgramData</code>).
                        <br />
                        <code>%programfiles%</code> - This corresponds to the <code>ProgramFiles</code> environment variable. This leads to your{" "}
                        <code>Program Files</code> folder on Windows (ex. <code>C:\Program Files</code>).
                        <br />
                        <code>%localappdata%</code> - This corresponds to the <code>LOCALAPPDATA</code> environment variable. This leads to your{" "}
                        <code>AppData/Local</code> folder on Windows (ex. <code>C:\Users\USERNAME\AppData\Local</code>).
                        <br />
                        <code>%temp%</code> - This corresponds to the <code>TEMP</code> environment variable. This leads to your <code>Temp</code> folder on
                        Windows (ex. <code>C:\Users\USERNAME\AppData\Local\Temp</code>).
                        <br />
                        <code>%tmp%</code> - This corresponds to the <code>TMP</code> environment variable. This leads to your <code>Temp</code> folder on
                        Windows (ex. <code>C:\Users\USERNAME\AppData\Local\Temp</code>).
                        <br />
                        <code>%tmpdir%</code> - This corresponds to the <code>TMPDIR</code> environment variable. This leads to your temp folder on Linux and
                        macOS (ex. <code>/var/folders/cn/rqmj4cps1_10dkhr6krq0yww0000gn/T/</code>).
                        <br />
                        <code>%public%</code> - This corresponds to the <code>PUBLIC</code> environment variable. This leads to your public folder on Windows
                        (ex. <code>C:\Users\Public</code>).
                        <br />
                        <code>%Home%</code> - This corresponds to the <code>HOME</code> environment variable. This leads to your user folder on Windows, Linux,
                        and macOS.
                        <br />
                        <code>%APP_DATA_FOLDER_PATH%</code> - This corresponds to the app's data folder path (the path where the app stores all of its data,
                        such as configs, temporary world copies, etc.).
                    </CollapsibleSection>
                    <MinecraftWorldFoldersOption
                        configOption="isolatedMinecraftWorldsFolders"
                        selectDialogOptions={{
                            buttonLabel: "Add to Extra Minecraft Data Folders",
                            message: "Select a folder to add to the list of extra Minecraft data folders",
                            title: "Add Extra Minecraft Data Folder",
                        }}
                    />
                    <br class="nsel ndrg" />
                    <label class="nsel ndrg">Extra Minecraft Data Folders</label>
                    <CollapsibleSection title="Help">
                        <p>The extra Minecraft data folders, should be globs.</p>
                        <p>
                            These are folders that will directly contain a <code>minecraftWorlds</code> or <code>worlds</code> folder containing all your
                            Minecraft world folders.
                        </p>
                        <p>
                            These are <b>not</b> shown on the start screen unless you click show more.
                        </p>
                        <p>Globs containing symlinks are fully supported.</p>
                        <br />
                        <p>These globs support several environment variables.</p>
                        <p>The following variables are supported:</p>
                        <code>%appdata%</code> - This corresponds to the <code>APPDATA</code> environment variable. This leads to your{" "}
                        <code>AppData/Roaming</code> folder on Windows (ex. <code>C:\Users\USERNAME\AppData\Roaming</code>).
                        <br />
                        <code>Home/</code> (Case sensitive) - This must be placed at the start of the glob to be used. This corresponds to the <code>HOME</code>{" "}
                        environment variable. This leads to your user folder on Windows, Linux, and macOS.
                        <br />
                        <code>%userprofile%</code> - This corresponds to the <code>USERPROFILE</code> environment variable. This leads to your user folder on
                        Windows.
                        <br />
                        <code>%programdata%</code> - This corresponds to the <code>ProgramData</code> environment variable. This leads to your{" "}
                        <code>ProgramData</code> folder on Windows (ex. <code>C:\ProgramData</code>).
                        <br />
                        <code>%programfiles%</code> - This corresponds to the <code>ProgramFiles</code> environment variable. This leads to your{" "}
                        <code>Program Files</code> folder on Windows (ex. <code>C:\Program Files</code>).
                        <br />
                        <code>%localappdata%</code> - This corresponds to the <code>LOCALAPPDATA</code> environment variable. This leads to your{" "}
                        <code>AppData/Local</code> folder on Windows (ex. <code>C:\Users\USERNAME\AppData\Local</code>).
                        <br />
                        <code>%temp%</code> - This corresponds to the <code>TEMP</code> environment variable. This leads to your <code>Temp</code> folder on
                        Windows (ex. <code>C:\Users\USERNAME\AppData\Local\Temp</code>).
                        <br />
                        <code>%tmp%</code> - This corresponds to the <code>TMP</code> environment variable. This leads to your <code>Temp</code> folder on
                        Windows (ex. <code>C:\Users\USERNAME\AppData\Local\Temp</code>).
                        <br />
                        <code>%tmpdir%</code> - This corresponds to the <code>TMPDIR</code> environment variable. This leads to your temp folder on Linux and
                        macOS (ex. <code>/var/folders/cn/rqmj4cps1_10dkhr6krq0yww0000gn/T/</code>).
                        <br />
                        <code>%public%</code> - This corresponds to the <code>PUBLIC</code> environment variable. This leads to your public folder on Windows
                        (ex. <code>C:\Users\Public</code>).
                        <br />
                        <code>%Home%</code> - This corresponds to the <code>HOME</code> environment variable. This leads to your user folder on Windows, Linux,
                        and macOS.
                        <br />
                        <code>%APP_DATA_FOLDER_PATH%</code> - This corresponds to the app's data folder path (the path where the app stores all of its data,
                        such as configs, temporary world copies, etc.).
                    </CollapsibleSection>
                    <MinecraftWorldFoldersOption
                        configOption="extraMinecraftDataFolders"
                        selectDialogOptions={{
                            buttonLabel: "Add to Extra Minecraft Data Folders",
                            message: "Select a folder to add to the list of extra Minecraft data folders",
                            title: "Add Extra Minecraft Data Folder",
                        }}
                    />
                    <br class="nsel ndrg" />
                    <label class="nsel ndrg">Extra Isolated Minecraft Data Folders</label>
                    <CollapsibleSection title="Help">
                        <p>The extra isolated Minecraft data folders, should be globs.</p>
                        <p>
                            These are folders that directly contain all your Minecraft world folders. The app will not be able to access development resource or
                            behavior packs that worlds in these folders are using, only resource and behavior packs that are stored in the worlds files.
                        </p>
                        <p>
                            These are <b>not</b> shown on the start screen unless you click show more.
                        </p>
                        <p>Globs containing symlinks are fully supported.</p>
                        <br />
                        <p>These globs support several environment variables.</p>
                        <p>The following variables are supported:</p>
                        <code>%appdata%</code> - This corresponds to the <code>APPDATA</code> environment variable. This leads to your{" "}
                        <code>AppData/Roaming</code> folder on Windows (ex. <code>C:\Users\USERNAME\AppData\Roaming</code>).
                        <br />
                        <code>Home/</code> (Case sensitive) - This must be placed at the start of the glob to be used. This corresponds to the <code>HOME</code>{" "}
                        environment variable. This leads to your user folder on Windows, Linux, and macOS.
                        <br />
                        <code>%userprofile%</code> - This corresponds to the <code>USERPROFILE</code> environment variable. This leads to your user folder on
                        Windows.
                        <br />
                        <code>%programdata%</code> - This corresponds to the <code>ProgramData</code> environment variable. This leads to your{" "}
                        <code>ProgramData</code> folder on Windows (ex. <code>C:\ProgramData</code>).
                        <br />
                        <code>%programfiles%</code> - This corresponds to the <code>ProgramFiles</code> environment variable. This leads to your{" "}
                        <code>Program Files</code> folder on Windows (ex. <code>C:\Program Files</code>).
                        <br />
                        <code>%localappdata%</code> - This corresponds to the <code>LOCALAPPDATA</code> environment variable. This leads to your{" "}
                        <code>AppData/Local</code> folder on Windows (ex. <code>C:\Users\USERNAME\AppData\Local</code>).
                        <br />
                        <code>%temp%</code> - This corresponds to the <code>TEMP</code> environment variable. This leads to your <code>Temp</code> folder on
                        Windows (ex. <code>C:\Users\USERNAME\AppData\Local\Temp</code>).
                        <br />
                        <code>%tmp%</code> - This corresponds to the <code>TMP</code> environment variable. This leads to your <code>Temp</code> folder on
                        Windows (ex. <code>C:\Users\USERNAME\AppData\Local\Temp</code>).
                        <br />
                        <code>%tmpdir%</code> - This corresponds to the <code>TMPDIR</code> environment variable. This leads to your temp folder on Linux and
                        macOS (ex. <code>/var/folders/cn/rqmj4cps1_10dkhr6krq0yww0000gn/T/</code>).
                        <br />
                        <code>%public%</code> - This corresponds to the <code>PUBLIC</code> environment variable. This leads to your public folder on Windows
                        (ex. <code>C:\Users\Public</code>).
                        <br />
                        <code>%Home%</code> - This corresponds to the <code>HOME</code> environment variable. This leads to your user folder on Windows, Linux,
                        and macOS.
                        <br />
                        <code>%APP_DATA_FOLDER_PATH%</code> - This corresponds to the app's data folder path (the path where the app stores all of its data,
                        such as configs, temporary world copies, etc.).
                    </CollapsibleSection>
                    <MinecraftWorldFoldersOption
                        configOption="extraIsolatedMinecraftWorldsFolders"
                        selectDialogOptions={{
                            buttonLabel: "Add to Extra Minecraft Data Folders",
                            message: "Select a folder to add to the list of extra Minecraft data folders",
                            title: "Add Extra Minecraft Data Folder",
                        }}
                    />
                </div>
            );
        case "video":
            return (
                <div
                    class="fix-scroll-lag"
                    style="width: -webkit-fill-available; height: -webkit-fill-available; padding: 10px; display: flex; flex-direction: column; overflow: auto;"
                >
                    <label for="settings_video_theme" class="nsel ndrg">
                        Theme
                    </label>
                    <select
                        id="settings_video_theme"
                        class="nsel ndrg"
                        style="width: auto;"
                        onChange={(event: TargetedEvent<HTMLSelectElement, Event>): void => {
                            config.theme = event.currentTarget.value as typeof config.theme;
                        }}
                    >
                        <option value="auto" selected={config.theme === "auto"}>
                            Auto
                        </option>
                        <option value="dark" selected={config.theme === "dark"}>
                            Dark
                        </option>
                        <option value="light" selected={config.theme === "light"}>
                            Light
                        </option>
                    </select>
                </div>
            );
        case "audio":
            return (
                <Notice
                    title="No Settings"
                    subtitle="This settings tab is empty."
                    detail={`The ${props.selectedTab} settings tab does not have any settings.`}
                    image="generic_empty"
                />
            );
        case "hidden_worlds": {
            const worldSelectorContainerRef: RefObject<HTMLDivElement> = useRef(null);
            useEffect((): (() => void) => {
                const abortController: AbortController = new AbortController();
                const signal: AbortSignal = abortController.signal;
                void (async (): Promise<void> => {
                    if (signal.aborted) return;
                    /**
                     * An array of file paths of favorited worlds normalized using {@link normalizePath}.
                     */
                    const hiddenWorldsData: readonly string[] | null =
                        existsSync(path.join(APP_DATA_FOLDER_PATH, "hidden_worlds.json")) ?
                            await (async (): Promise<string[] | null> => {
                                try {
                                    const hiddenWorldsData = JSON.parse(
                                        await readFile(path.join(APP_DATA_FOLDER_PATH, "hidden_worlds.json"), { encoding: "utf-8", signal })
                                    ) as string[];
                                    if (signal.aborted) return null;
                                    // Verify that the data is an array.
                                    if (!(hiddenWorldsData instanceof Array)) {
                                        throw new TypeError(
                                            `The hidden_worlds.json file is not an array. path: ${path.join(APP_DATA_FOLDER_PATH, "hidden_worlds.json")}`,
                                            {
                                                cause: { path: path.join(APP_DATA_FOLDER_PATH, "hidden_worlds.json"), data: hiddenWorldsData },
                                            }
                                        );
                                    }
                                    // Verify that the array contains only strings.
                                    const nonStringIndex: number = hiddenWorldsData.findIndex((path: string): boolean => typeof path !== "string");
                                    if (nonStringIndex !== -1) {
                                        throw new TypeError(
                                            `The hidden_worlds.json file contains non-string values. path: ${path.join(APP_DATA_FOLDER_PATH, "hidden_worlds.json")} index: ${nonStringIndex}`,
                                            {
                                                cause: {
                                                    path: path.join(APP_DATA_FOLDER_PATH, "hidden_worlds.json"),
                                                    data: hiddenWorldsData,
                                                    badIndex: nonStringIndex,
                                                },
                                            }
                                        );
                                    }
                                    return hiddenWorldsData.map(normalizePath);
                                } catch (e) {
                                    if (signal.aborted) return null;
                                    console.error("Error reading hidden_worlds.json:", e);
                                }
                                return null;
                            })()
                        :   null;
                    if (signal.aborted || !worldSelectorContainerRef.current) return;
                    if (hiddenWorldsData?.length) {
                        // OPTIMIZE: Make this only check the actual known hidden worlds paths.
                        // TODO: Make it so that wen the user unhides the last hidden world in this menu, it automatically replaces the list with the No Hidden Worlds notice.
                        render(<WorldSelector hiddenMode />, worldSelectorContainerRef.current);
                        return;
                    }
                    render(
                        <Notice
                            title="No Hidden Worlds"
                            subtitle={null}
                            detail='You haven&apos;t hidden any worlds yet. You can hide a world by right-clicking it in the world selector, and selecting "Hide".'
                            image="no_worlds_yet"
                            style={{ height: "auto" }}
                        />,
                        worldSelectorContainerRef.current
                    );
                })();
                return (): void => {
                    abortController.abort();
                    if (worldSelectorContainerRef.current) render(null, worldSelectorContainerRef.current);
                };
            });
            return (
                <div
                    class="fix-scroll-lag"
                    style="width: -webkit-fill-available; height: -webkit-fill-available; padding: 10px; display: flex; flex-direction: column; overflow: auto;"
                    ref={worldSelectorContainerRef}
                >
                    <LoadingScreenContents message="Loading hidden worlds..." />
                </div>
            );
        }
        case "integrations":
            return (
                <UnderConstruction
                    subtitle="This settings tab is under construction."
                    detail={`The ${props.selectedTab} settings tab has not been implemented yet.`}
                />
            );
        case "advanced":
            return (
                <div
                    class="fix-scroll-lag"
                    style="width: -webkit-fill-available; height: -webkit-fill-available; padding: 10px; display: flex; flex-direction: column; overflow: auto;"
                >
                    <label
                        for="settings_advanced_useAsyncModeInEntryViews"
                        class="nsel ndrg"
                        title="Whether to use async mode in entry views.

Async mode loads NBT data for entries only when the page containing them is selected or when searching through them.

It loads data as needed and unloads it after, this makes the initial view load faster and dramatically reduces memory usage, but makes it slightly slower to switch between pages, and makes searching through entries a lot slower.

- Auto: Automatically determine whether async mode should be used based on the number of entries in the view and the total number of LevelDB keys in the world.
- Always: Use async mode in entry views.
- Never: Don't use async mode in entry views."
                    >
                        Use Async Mode in Entry Views
                    </label>
                    <select
                        id="settings_advanced_useAsyncModeInEntryViews"
                        class="nsel ndrg"
                        title="Whether to use async mode in entry views.

Async mode loads NBT data for entries only when the page containing them is selected or when searching through them.

It loads data as needed and unloads it after, this makes the initial view load faster and dramatically reduces memory usage, but makes it slightly slower to switch between pages, and makes searching through entries a lot slower.

- Auto: Automatically determine whether async mode should be used based on the number of entries in the view and the total number of LevelDB keys in the world.
- Always: Use async mode in entry views.
- Never: Don't use async mode in entry views."
                        onChange={(event: TargetedEvent<HTMLSelectElement, Event>): void => {
                            config.useAsyncModeInEntryViews = event.currentTarget.value === "auto" ? "auto" : event.currentTarget.value === "true";
                        }}
                    >
                        <option value="auto" selected={config.useAsyncModeInEntryViews === "auto"}>
                            Auto
                        </option>
                        <option value="true" selected={config.useAsyncModeInEntryViews === true}>
                            Always
                        </option>
                        <option value="false" selected={config.useAsyncModeInEntryViews === false}>
                            Never
                        </option>
                    </select>
                    <br class="nsel ndrg" />
                    <label
                        for="settings_advanced_asyncModeEntryThreshold"
                        class="nsel ndrg"
                        title='When useAsyncModeInEntryViews is "auto", this is the number of entries in the view before async mode is used.'
                    >
                        Async Mode Entry Threshold
                    </label>
                    <input
                        id="settings_advanced_asyncModeEntryThreshold"
                        type="number"
                        min="1"
                        step="1"
                        value={config.asyncModeEntryThreshold}
                        placeholder={config.constants.defaults.asyncModeEntryThreshold.toString()}
                        onInput={textBoxOnInputValidationHandler}
                        ref={createDOMInputOnChangeHandlerRef((event: Event): void => {
                            if (!(event.currentTarget instanceof HTMLInputElement)) return;
                            if (!event.currentTarget.checkValidity()) {
                                event.currentTarget.value = config.asyncModeEntryThreshold.toString();
                                event.currentTarget.style.outline = "";
                                return;
                            }
                            const newValue: number = event.currentTarget.valueAsNumber;
                            config.asyncModeEntryThreshold = Number.isNaN(newValue) ? undefined : newValue;
                            const resolvedNewValue: number = config.asyncModeEntryThreshold;
                            if (Number.isNaN(newValue)) event.currentTarget.value = resolvedNewValue.toString();
                        })}
                    />
                    <br class="nsel ndrg" />
                    <label
                        for="settings_advanced_asyncModeTotalKeyCountThreshold"
                        class="nsel ndrg"
                        title='When useAsyncModeInEntryViews is "auto", this is the total number of LevelDB keys in the world before async mode is used.'
                    >
                        Async Mode Total Key Count Threshold
                    </label>
                    <input
                        id="settings_advanced_asyncModeTotalKeyCountThreshold"
                        type="number"
                        min="1"
                        step="1"
                        value={config.asyncModeTotalKeyCountThreshold}
                        placeholder={config.constants.defaults.asyncModeEntryThreshold.toString()}
                        onInput={textBoxOnInputValidationHandler}
                        ref={createDOMInputOnChangeHandlerRef((event: Event): void => {
                            if (!(event.currentTarget instanceof HTMLInputElement)) return;
                            if (!event.currentTarget.checkValidity()) {
                                event.currentTarget.value = config.asyncModeEntryThreshold.toString();
                                event.currentTarget.style.outline = "";
                                return;
                            }
                            const newValue: number = event.currentTarget.valueAsNumber;
                            config.asyncModeEntryThreshold = Number.isNaN(newValue) ? undefined : newValue;
                            const resolvedNewValue: number = config.asyncModeEntryThreshold;
                            if (Number.isNaN(newValue)) event.currentTarget.value = resolvedNewValue.toString();
                        })}
                    />
                    <br class="nsel ndrg" />
                    <label
                        for="settings_advanced_noLookupEntityDimensionDigestKeyThreshold"
                        class="nsel ndrg"
                        title="The number of Digest LevelDB keys in the world that will disable looking up the dimension of entities in the Entities left sidebar tab."
                    >
                        No Lookup Entity Dimension Digest Key Threshold
                    </label>
                    <input
                        id="settings_advanced_noLookupEntityDimensionDigestKeyThreshold"
                        type="number"
                        min="1"
                        step="1"
                        value={config.noLookupEntityDimensionDigestKeyThreshold}
                        placeholder={config.constants.defaults.noLookupEntityDimensionDigestKeyThreshold.toString()}
                        onInput={textBoxOnInputValidationHandler}
                        ref={createDOMInputOnChangeHandlerRef((event: Event): void => {
                            if (!(event.currentTarget instanceof HTMLInputElement)) return;
                            if (!event.currentTarget.checkValidity()) {
                                event.currentTarget.value = config.noLookupEntityDimensionDigestKeyThreshold.toString();
                                event.currentTarget.style.outline = "";
                                return;
                            }
                            const newValue: number = event.currentTarget.valueAsNumber;
                            config.noLookupEntityDimensionDigestKeyThreshold = Number.isNaN(newValue) ? undefined : newValue;
                            const resolvedNewValue: number = config.noLookupEntityDimensionDigestKeyThreshold;
                            if (Number.isNaN(newValue)) event.currentTarget.value = resolvedNewValue.toString();
                        })}
                    />
                    <hr />
                    <h2>Editors</h2>
                    <h3 style={{ marginTop: 0 /* This is because there is a higher-level header directly above. */ }}>Node Editor</h3>
                    {/* FIXME (UX): The hover info for this option is truncated. */}
                    <label
                        for="settings_advanced_nodeEditorValueOutOfBoundsAction"
                        class="nsel ndrg"
                        title='What to do when an out-of-bounds value is entered in the Node editor.

- `"discard_bits_auto"`: Discards higher bits, if the value is negative it will discard bits as if it was a signed integer, if it is positive it will discard bits as if it was an unsigned integer. If the value is not an integer, it will clamp the value instead. ex. for a byte, -129 would become 127 and 384 would become 128.
- `"discard_bits_signed"`: Discards higher bits, will discard bits as if it was a signed integer. If the value is not an integer, it will clamp the value instead. ex. for a byte, -129 would become 127 and 384 would become -128.
- `"clamp"`: Clamp the value to the closest bound. ex. for a byte, -129 would become -128 and 384 would become 255.
- `"error"`: Treats it like an error and does not allow the input, like how it responds to entering NaN into a byte&apos;s value.
- `"ignore_with_warn"`: Ignores the issue and lets you enter the value anyways, but flashes the text box yellow and (in the future) shows a warning message.
- `"ignore"`: Ignores the issue and lets you enter the value anyways.'
                    >
                        Out-of-Bounds Value Action
                    </label>
                    <select
                        id="settings_advanced_nodeEditorValueOutOfBoundsAction"
                        class="nsel ndrg"
                        title='What to do when an out-of-bounds value is entered in the Node editor.

- `"discard_bits_auto"`: Discards higher bits, if the value is negative it will discard bits as if it was a signed integer, if it is positive it will discard bits as if it was an unsigned integer. If the value is not an integer, it will clamp the value instead. ex. for a byte, -129 would become 127 and 384 would become 128.
- `"discard_bits_signed"`: Discards higher bits, will discard bits as if it was a signed integer. If the value is not an integer, it will clamp the value instead. ex. for a byte, -129 would become 127 and 384 would become -128.
- `"clamp"`: Clamp the value to the closest bound. ex. for a byte, -129 would become -128 and 384 would become 255.
- `"error"`: Treats it like an error and does not allow the input, like how it responds to entering NaN into a byte&apos;s value.
- `"ignore_with_warn"`: Ignores the issue and lets you enter the value anyways, but flashes the text box yellow and (in the future) shows a warning message.
- `"ignore"`: Ignores the issue and lets you enter the value anyways.'
                        // TEMP: When the warning messages in the Node editor are implemented, remove the "(in the future)" text above.
                        onChange={(event: TargetedEvent<HTMLSelectElement, Event>): void => {
                            config.nodeEditorValueOutOfBoundsAction = event.currentTarget.value as typeof config.nodeEditorValueOutOfBoundsAction;
                        }}
                    >
                        <option value="discard_bits_auto" selected={config.nodeEditorValueOutOfBoundsAction === "discard_bits_auto"}>
                            Discard Bits (Automatic Signedness)
                        </option>
                        <option value="discard_bits_signed" selected={config.nodeEditorValueOutOfBoundsAction === "discard_bits_signed"}>
                            Discard Bits (Signed)
                        </option>
                        <option value="clamp" selected={config.nodeEditorValueOutOfBoundsAction === "clamp"}>
                            Clamp (Default)
                        </option>
                        <option value="error" selected={config.nodeEditorValueOutOfBoundsAction === "error"}>
                            Error
                        </option>
                        <option value="ignore_with_warn" selected={config.nodeEditorValueOutOfBoundsAction === "ignore_with_warn"}>
                            Ignore With Warning
                        </option>
                        <option value="ignore" selected={config.nodeEditorValueOutOfBoundsAction === "ignore"}>
                            Ignore
                        </option>
                    </select>
                    <hr />
                    <h2>2D World Map</h2>
                    <label
                        for="settings_advanced_showChunkDeletionWarnings"
                        class="nsel ndrg"
                        title={`Whether to show a warning prompt before deleting a chunk.

Default: ${config.constants.defaults.views.world.modeSettings["2D"].showChunkDeletionWarnings}`}
                    >
                        <input
                            id="settings_advanced_showChunkDeletionWarnings"
                            type="checkbox"
                            checked={config.views.world.modeSettings["2D"].showChunkDeletionWarnings}
                            onChange={(event: TargetedEvent<HTMLInputElement, Event>): void => {
                                config.views.world.modeSettings["2D"].showChunkDeletionWarnings = event.currentTarget.checked;
                            }}
                        />
                        Show Chunk Deletion Warnings
                    </label>
                    {/* <br class="nsel ndrg" />
                    <label
                        for="settings_advanced_Whether to modify the coordinates based on the nether scale when switching to/from the nether dimension."
                        class="nsel ndrg"
                        title={`Whether to modify the coordinates based on the nether scale when switching to/from the nether dimension.

Default: ${config.constants.defaults.views.world.modeSettings["2D"].applyNetherScaleToCoordinatesWhenSwitchingToOrFromNether}`}
                    >
                        <input
                            id="settings_advanced_applyNetherScaleToCoordinatesWhenSwitchingToOrFromNether"
                            type="checkbox"
                            checked={config.views.world.modeSettings["2D"].applyNetherScaleToCoordinatesWhenSwitchingToOrFromNether}
                            onChange={(event: TargetedEvent<HTMLInputElement, Event>): void => {
                                config.views.world.modeSettings["2D"].applyNetherScaleToCoordinatesWhenSwitchingToOrFromNether = event.currentTarget.checked;
                            }}
                        />
                        Apply Nether Scale To Coordinates When Switching to or From the Nether
                    </label> */}
                    <br class="nsel ndrg" />
                    <label
                        for="settings_advanced_checkCachedDBKeysForBiomeDataKeysIfAvailable"
                        class="nsel ndrg"
                        title={`If enabled, will cache a compiled a set of the biome data keys from the TabManagerTab.cachedDBKeys object mapped to hex strings, and it will check that for the biome data's DB keys instead of attempting to read them from the LevelDB.

Disabling this may slightly decrease memory usage but not by very much, and this will drastically slow down chunk loading and result in way more reads from the LevelDB.

Default: ${config.constants.defaults.views.world.modeSettings["2D"].checkCachedDBKeysForBiomeDataKeysIfAvailable}`}
                    >
                        <input
                            id="settings_advanced_checkCachedDBKeysForBiomeDataKeysIfAvailable"
                            type="checkbox"
                            checked={config.views.world.modeSettings["2D"].checkCachedDBKeysForBiomeDataKeysIfAvailable}
                            onChange={(event: TargetedEvent<HTMLInputElement, Event>): void => {
                                config.views.world.modeSettings["2D"].checkCachedDBKeysForBiomeDataKeysIfAvailable = event.currentTarget.checked;
                            }}
                        />
                        Check Cached DB Keys for Biome Data Keys if Available
                    </label>
                    <br class="nsel ndrg" />
                    <label
                        for="settings_advanced_useData3DHeightmapForSurfaceBiomePosition"
                        class="nsel ndrg"
                        title={`Whether to use the Data3D heightmap to find the position of the surface biome.

If false, it will get the surface biome from the highest point on the highest subchunk with biome data.

This is experimental.

Default: ${config.constants.defaults.views.world.modeSettings["2D"].useData3DHeightmapForSurfaceBiomePosition}`}
                    >
                        <input
                            id="settings_advanced_useData3DHeightmapForSurfaceBiomePosition"
                            type="checkbox"
                            checked={config.views.world.modeSettings["2D"].useData3DHeightmapForSurfaceBiomePosition}
                            onChange={(event: TargetedEvent<HTMLInputElement, Event>): void => {
                                config.views.world.modeSettings["2D"].useData3DHeightmapForSurfaceBiomePosition = event.currentTarget.checked;
                            }}
                        />
                        Use Data3D Heightmap for Surface Biome Position - Experimental (this is known to be buggy in some cases)
                    </label>
                    <br class="nsel ndrg" />
                    <label
                        for="settings_advanced_useGrassTintColorInsteadOfBiomeColorForOldChunkFormats"
                        class="nsel ndrg"
                        title={`Whether to use the grass tint color contained within old chunk formats like Data2DLegacy and LegacyTerrain instead of the biome color.

Default: ${config.constants.defaults.views.world.modeSettings["2D"].useGrassTintColorInsteadOfBiomeColorForOldChunkFormats}`}
                    >
                        <input
                            id="settings_advanced_useGrassTintColorInsteadOfBiomeColorForOldChunkFormats"
                            type="checkbox"
                            checked={config.views.world.modeSettings["2D"].useGrassTintColorInsteadOfBiomeColorForOldChunkFormats}
                            onChange={(event: TargetedEvent<HTMLInputElement, Event>): void => {
                                config.views.world.modeSettings["2D"].useGrassTintColorInsteadOfBiomeColorForOldChunkFormats = event.currentTarget.checked;
                            }}
                        />
                        Use Grass Tint Color Instead of Biome Color for Old Chunk Formats
                    </label>
                    <br class="nsel ndrg" />
                    <label
                        for="settings_advanced_minMapScale"
                        class="nsel ndrg"
                        title="The minimum map scale for the world view in 2D mode.

The scale is how many pixels on the screen each chunk takes up.

This is the limit of how far you can zoom out.

NOTE: 1 is absurdly laggy, 3 is a little laggy, 4 isn't too bad, 8 is fine."
                    >
                        Minimum Map Scale
                    </label>
                    <input
                        id="settings_advanced_minMapScale"
                        type="number"
                        min={Number.MIN_VALUE}
                        step="any"
                        value={config.views.world.modeSettings["2D"].minMapScale}
                        placeholder={config.constants.defaults.views.world.modeSettings["2D"].minMapScale.toString()}
                        onInput={textBoxOnInputValidationHandler}
                        ref={createDOMInputOnChangeHandlerRef((event: Event): void => {
                            if (!(event.currentTarget instanceof HTMLInputElement)) return;
                            if (!event.currentTarget.checkValidity()) {
                                event.currentTarget.value = config.views.world.modeSettings["2D"].minMapScale.toString();
                                event.currentTarget.style.outline = "";
                                return;
                            }
                            const newValue: number = event.currentTarget.valueAsNumber;
                            config.views.world.modeSettings["2D"].minMapScale = Number.isNaN(newValue) ? undefined : newValue;
                            const resolvedNewValue: number = config.views.world.modeSettings["2D"].minMapScale;
                            if (Number.isNaN(newValue)) event.currentTarget.value = resolvedNewValue.toString();
                            setDefaultMapScale: {
                                const defaultMapScaleOptionElement: HTMLElement | undefined = $("#settings_advanced_defaultMapScale")[0];
                                if (config.views.world.modeSettings["2D"].defaultMapScale < resolvedNewValue) {
                                    config.views.world.modeSettings["2D"].defaultMapScale = resolvedNewValue;
                                    if (!(defaultMapScaleOptionElement instanceof HTMLInputElement)) break setDefaultMapScale;
                                    defaultMapScaleOptionElement.value = resolvedNewValue.toString();
                                } else if (!(defaultMapScaleOptionElement instanceof HTMLInputElement)) break setDefaultMapScale;
                                defaultMapScaleOptionElement.min = resolvedNewValue.toString();
                            }
                            setMaxMapScale: {
                                if (config.views.world.modeSettings["2D"].maxMapScale >= resolvedNewValue) break setMaxMapScale;
                                const maxMapScaleOptionElement: HTMLElement | undefined = $("#settings_advanced_maxMapScale")[0];
                                config.views.world.modeSettings["2D"].maxMapScale = resolvedNewValue;
                                if (!(maxMapScaleOptionElement instanceof HTMLInputElement)) break setMaxMapScale;
                                maxMapScaleOptionElement.value = resolvedNewValue.toString();
                            }
                        })}
                    />
                    <br class="nsel ndrg" />
                    <label
                        for="settings_advanced_maxMapScale"
                        class="nsel ndrg"
                        title="The maximum map scale for the world view in 2D mode.

The scale is how many pixels on the screen each chunk takes up.

This is the limit of how far you can zoom in."
                    >
                        Maximum Map Scale
                    </label>
                    <input
                        id="settings_advanced_maxMapScale"
                        type="number"
                        min={Number.MIN_VALUE}
                        step="any"
                        value={config.views.world.modeSettings["2D"].maxMapScale}
                        placeholder={config.constants.defaults.views.world.modeSettings["2D"].maxMapScale.toString()}
                        onInput={textBoxOnInputValidationHandler}
                        ref={createDOMInputOnChangeHandlerRef((event: Event): void => {
                            if (!(event.currentTarget instanceof HTMLInputElement)) return;
                            if (!event.currentTarget.checkValidity()) {
                                event.currentTarget.value = config.views.world.modeSettings["2D"].maxMapScale.toString();
                                event.currentTarget.style.outline = "";
                                return;
                            }
                            const newValue: number = event.currentTarget.valueAsNumber;
                            config.views.world.modeSettings["2D"].maxMapScale = Number.isNaN(newValue) ? undefined : newValue;
                            const resolvedNewValue: number = config.views.world.modeSettings["2D"].maxMapScale;
                            if (Number.isNaN(newValue)) event.currentTarget.value = resolvedNewValue.toString();
                            setDefaultMapScale: {
                                const defaultMapScaleOptionElement: HTMLElement | undefined = $("#settings_advanced_defaultMapScale")[0];
                                if (config.views.world.modeSettings["2D"].defaultMapScale > resolvedNewValue) {
                                    config.views.world.modeSettings["2D"].defaultMapScale = resolvedNewValue;
                                    if (!(defaultMapScaleOptionElement instanceof HTMLInputElement)) break setDefaultMapScale;
                                    defaultMapScaleOptionElement.value = resolvedNewValue.toString();
                                } else if (!(defaultMapScaleOptionElement instanceof HTMLInputElement)) break setDefaultMapScale;
                                defaultMapScaleOptionElement.max = resolvedNewValue.toString();
                            }
                            setMinMapScale: {
                                if (config.views.world.modeSettings["2D"].minMapScale <= resolvedNewValue) break setMinMapScale;
                                const minMapScaleOptionElement: HTMLElement | undefined = $("#settings_advanced_minMapScale")[0];
                                config.views.world.modeSettings["2D"].minMapScale = resolvedNewValue;
                                if (!(minMapScaleOptionElement instanceof HTMLInputElement)) break setMinMapScale;
                                minMapScaleOptionElement.value = resolvedNewValue.toString();
                            }
                        })}
                    />
                    <br class="nsel ndrg" />
                    <label
                        for="settings_advanced_defaultMapScale"
                        class="nsel ndrg"
                        title="The default map scale for the world view in 2D mode.

The scale is how many pixels on the screen each chunk takes up.

Both smaller and larger scales can increase lag, smaller scales increase lag due to an increased number of chunks that need to be rendered, larger scales increase lag due to an increased amount of manual scaling that will need to be done to the chunk's color data."
                    >
                        Default Map Scale
                    </label>
                    <input
                        id="settings_advanced_defaultMapScale"
                        type="number"
                        min={config.views.world.modeSettings["2D"].minMapScale}
                        max={config.views.world.modeSettings["2D"].maxMapScale}
                        step="any"
                        value={config.views.world.modeSettings["2D"].defaultMapScale}
                        placeholder={config.constants.defaults.views.world.modeSettings["2D"].defaultMapScale.toString()}
                        onInput={textBoxOnInputValidationHandler}
                        ref={createDOMInputOnChangeHandlerRef((event: Event): void => {
                            if (!(event.currentTarget instanceof HTMLInputElement)) return;
                            if (!event.currentTarget.checkValidity()) {
                                event.currentTarget.value = config.views.world.modeSettings["2D"].defaultMapScale.toString();
                                event.currentTarget.style.outline = "";
                                return;
                            }
                            const newValue: number = event.currentTarget.valueAsNumber;
                            config.views.world.modeSettings["2D"].defaultMapScale = Number.isNaN(newValue) ? undefined : newValue;
                            const resolvedNewValue: number = config.views.world.modeSettings["2D"].defaultMapScale;
                            if (Number.isNaN(newValue)) event.currentTarget.value = resolvedNewValue.toString();
                        })}
                    />
                    <br class="nsel ndrg" />
                    <label
                        for="settings_advanced_mapGoToPositionAnimationDuration"
                        class="nsel ndrg"
                        title="How long the animation for sliding the map to a specific position takes in milliseconds."
                    >
                        Map Go to Position Animation Duration (ms)
                    </label>
                    <input
                        id="settings_advanced_mapGoToPositionAnimationDuration"
                        type="number"
                        min="0"
                        step="1"
                        value={config.views.world.modeSettings["2D"].mapGoToPositionAnimationDuration}
                        placeholder={config.constants.defaults.views.world.modeSettings["2D"].mapGoToPositionAnimationDuration.toString()}
                        onInput={textBoxOnInputValidationHandler}
                        ref={createDOMInputOnChangeHandlerRef((event: Event): void => {
                            if (!(event.currentTarget instanceof HTMLInputElement)) return;
                            if (!event.currentTarget.checkValidity()) {
                                event.currentTarget.value = config.views.world.modeSettings["2D"].mapGoToPositionAnimationDuration.toString();
                                event.currentTarget.style.outline = "";
                                return;
                            }
                            const newValue: number = event.currentTarget.valueAsNumber;
                            config.views.world.modeSettings["2D"].mapGoToPositionAnimationDuration = Number.isNaN(newValue) ? undefined : newValue;
                            const resolvedNewValue: number = config.views.world.modeSettings["2D"].mapGoToPositionAnimationDuration;
                            if (Number.isNaN(newValue)) event.currentTarget.value = resolvedNewValue.toString();
                        })}
                    />
                    <hr />
                    <br class="nsel ndrg" />
                    <label
                        for="settings_advanced_heightMapMode"
                        class="nsel ndrg"
                        title='The height map mode for the 2D world map.

"difference" mode shades blocks based on a calculated slope value between two blocks in the height map based on their height difference.

"normalized" mode shades blocks based on their absolute y-level in the height map.'
                    >
                        Height Map Mode
                    </label>
                    <select
                        id="settings_advanced_heightMapMode"
                        class="nsel ndrg"
                        title='The height map mode for the 2D world map.

"difference" mode shades blocks based on a calculated slope value between two blocks in the height map based on their height difference.

"normalized" mode shades blocks based on their absolute y-level in the height map.'
                        onChange={(event: TargetedEvent<HTMLSelectElement, Event>): void => {
                            config.views.world.modeSettings["2D"].heightMapMode = event.currentTarget
                                .value as (typeof config.views.world.modeSettings)["2D"]["heightMapMode"];
                        }}
                    >
                        <option value="normalized" selected={config.views.world.modeSettings["2D"].heightMapMode === "normalized"}>
                            Normalized
                        </option>
                        <option value="difference" selected={config.views.world.modeSettings["2D"].heightMapMode === "difference"}>
                            Difference (Default)
                        </option>
                    </select>
                    <br class="nsel ndrg" />
                    <label
                        for="settings_advanced_heightMapDifferenceModeStrength"
                        class="nsel ndrg"
                        title='A multiplier applied to the calculated slope value between two blocks in the height map.

This affects how much a certain height difference will affect the shading.

This only applies when heightMapMode is "difference".'
                    >
                        Height Map Difference Mode Strength
                    </label>
                    <input
                        id="settings_advanced_heightMapDifferenceModeStrength"
                        type="number"
                        step="any"
                        value={config.views.world.modeSettings["2D"].heightMapDifferenceModeStrength}
                        placeholder={config.constants.defaults.views.world.modeSettings["2D"].heightMapDifferenceModeStrength.toString()}
                        onInput={textBoxOnInputValidationHandler}
                        ref={createDOMInputOnChangeHandlerRef((event: Event): void => {
                            if (!(event.currentTarget instanceof HTMLInputElement)) return;
                            if (!event.currentTarget.checkValidity()) {
                                event.currentTarget.value = config.views.world.modeSettings["2D"].heightMapDifferenceModeStrength.toString();
                                event.currentTarget.style.outline = "";
                                return;
                            }
                            const newValue: number = event.currentTarget.valueAsNumber;
                            config.views.world.modeSettings["2D"].heightMapDifferenceModeStrength = Number.isNaN(newValue) ? undefined : newValue;
                            const resolvedNewValue: number = config.views.world.modeSettings["2D"].heightMapDifferenceModeStrength;
                            if (Number.isNaN(newValue)) event.currentTarget.value = resolvedNewValue.toString();
                        })}
                    />
                    <br class="nsel ndrg" />
                    <label
                        for="settings_advanced_heightMapDifferenceModeMinTint"
                        class="nsel ndrg"
                        title='The minimum tint applied to blocks in the height map.

This only applies when heightMapMode is "difference".'
                    >
                        Height Map Difference Mode Minimum Tint
                    </label>
                    <input
                        id="settings_advanced_heightMapDifferenceModeMinTint"
                        type="number"
                        step="any"
                        value={config.views.world.modeSettings["2D"].heightMapDifferenceModeMinTint}
                        placeholder={config.constants.defaults.views.world.modeSettings["2D"].heightMapDifferenceModeMinTint.toString()}
                        onInput={textBoxOnInputValidationHandler}
                        ref={createDOMInputOnChangeHandlerRef((event: Event): void => {
                            if (!(event.currentTarget instanceof HTMLInputElement)) return;
                            if (!event.currentTarget.checkValidity()) {
                                event.currentTarget.value = config.views.world.modeSettings["2D"].heightMapDifferenceModeMinTint.toString();
                                event.currentTarget.style.outline = "";
                                return;
                            }
                            const newValue: number = event.currentTarget.valueAsNumber;
                            config.views.world.modeSettings["2D"].heightMapDifferenceModeMinTint = Number.isNaN(newValue) ? undefined : newValue;
                            const resolvedNewValue: number = config.views.world.modeSettings["2D"].heightMapDifferenceModeMinTint;
                            if (Number.isNaN(newValue)) event.currentTarget.value = resolvedNewValue.toString();
                        })}
                    />
                    <br class="nsel ndrg" />
                    <label
                        for="settings_advanced_heightMapDifferenceModeMaxTint"
                        class="nsel ndrg"
                        title='The maximum tint applied to blocks in the height map.

This only applies when heightMapMode is "difference".'
                    >
                        Height Map Difference Mode Maximum Tint
                    </label>
                    <input
                        id="settings_advanced_heightMapDifferenceModeMaxTint"
                        type="number"
                        step="any"
                        value={config.views.world.modeSettings["2D"].heightMapDifferenceModeMaxTint}
                        placeholder={config.constants.defaults.views.world.modeSettings["2D"].heightMapDifferenceModeMaxTint.toString()}
                        onInput={textBoxOnInputValidationHandler}
                        ref={createDOMInputOnChangeHandlerRef((event: Event): void => {
                            if (!(event.currentTarget instanceof HTMLInputElement)) return;
                            if (!event.currentTarget.checkValidity()) {
                                event.currentTarget.value = config.views.world.modeSettings["2D"].heightMapDifferenceModeMaxTint.toString();
                                event.currentTarget.style.outline = "";
                                return;
                            }
                            const newValue: number = event.currentTarget.valueAsNumber;
                            config.views.world.modeSettings["2D"].heightMapDifferenceModeMaxTint = Number.isNaN(newValue) ? undefined : newValue;
                            const resolvedNewValue: number = config.views.world.modeSettings["2D"].heightMapDifferenceModeMaxTint;
                            if (Number.isNaN(newValue)) event.currentTarget.value = resolvedNewValue.toString();
                        })}
                    />
                    <hr />
                    <br class="nsel ndrg" />
                    <label
                        for="settings_advanced_maxParallelChunkDeletions"
                        class="nsel ndrg"
                        title="The maximum number of chunks to delete simultaneously for the Delete Chunks in Range feature.

Higher numbers speed up deletion but cause more lag."
                    >
                        Max Parallel Chunk Deletions
                    </label>
                    <input
                        id="settings_advanced_maxParallelChunkDeletions"
                        type="number"
                        min="1"
                        step="1"
                        value={config.views.world.modeSettings["2D"].maxParallelChunkDeletions}
                        placeholder={config.constants.defaults.views.world.modeSettings["2D"].maxParallelChunkDeletions.toString()}
                        onInput={textBoxOnInputValidationHandler}
                        ref={createDOMInputOnChangeHandlerRef((event: Event): void => {
                            if (!(event.currentTarget instanceof HTMLInputElement)) return;
                            if (!event.currentTarget.checkValidity()) {
                                event.currentTarget.value = config.views.world.modeSettings["2D"].maxParallelChunkDeletions.toString();
                                event.currentTarget.style.outline = "";
                                return;
                            }
                            const newValue: number = event.currentTarget.valueAsNumber;
                            config.views.world.modeSettings["2D"].maxParallelChunkDeletions = Number.isNaN(newValue) ? undefined : newValue;
                            const resolvedNewValue: number = config.views.world.modeSettings["2D"].maxParallelChunkDeletions;
                            if (Number.isNaN(newValue)) event.currentTarget.value = resolvedNewValue.toString();
                        })}
                    />
                    <br class="nsel ndrg" />
                    <label
                        for="settings_advanced_parallelizeChunkLoading"
                        class="nsel ndrg"
                        title={`Whether to parallelize the chunk loading.

If set to false, it will load the chunks sequentially.

If set to true, it will load all the chunks simultaneously. This will be a lot faster, but will use more system resources and may cause short UI freezes at smaller zoom levels depending on the maxParallelLoadingChunks.

Default: ${config.constants.defaults.views.world.modeSettings["2D"].parallelizeChunkLoading}`}
                    >
                        <input
                            id="settings_advanced_parallelizeChunkLoading"
                            type="checkbox"
                            checked={config.views.world.modeSettings["2D"].parallelizeChunkLoading}
                            onChange={(event: TargetedEvent<HTMLInputElement, Event>): void => {
                                config.views.world.modeSettings["2D"].parallelizeChunkLoading = event.currentTarget.checked;
                            }}
                        />
                        Parallelize Chunk Loading
                    </label>
                    <br class="nsel ndrg" />
                    <label
                        for="settings_advanced_maxParallelLoadingChunks"
                        class="nsel ndrg"
                        title="The maximum number of chunks to load simultaneously.

Higher numbers speed up loading but cause more lag.

On larger worlds, each chunk causes more lag to load than it would on a smaller world due to having to search through a larger amount of LevelDB data.

2048 lags a bit while loading the chunks, but it loads them incredibly fast and after they are loaded it stops lagging."
                    >
                        Max Parallel Loading Chunks
                    </label>
                    <input
                        id="settings_advanced_maxParallelLoadingChunks"
                        type="number"
                        min="1"
                        step="1"
                        value={config.views.world.modeSettings["2D"].maxParallelLoadingChunks}
                        placeholder={config.constants.defaults.views.world.modeSettings["2D"].maxParallelLoadingChunks.toString()}
                        onInput={textBoxOnInputValidationHandler}
                        ref={createDOMInputOnChangeHandlerRef((event: Event): void => {
                            if (!(event.currentTarget instanceof HTMLInputElement)) return;
                            if (!event.currentTarget.checkValidity()) {
                                event.currentTarget.value = config.views.world.modeSettings["2D"].maxParallelLoadingChunks.toString();
                                event.currentTarget.style.outline = "";
                                return;
                            }
                            const newValue: number = event.currentTarget.valueAsNumber;
                            config.views.world.modeSettings["2D"].maxParallelLoadingChunks = Number.isNaN(newValue) ? undefined : newValue;
                            const resolvedNewValue: number = config.views.world.modeSettings["2D"].maxParallelLoadingChunks;
                            if (Number.isNaN(newValue)) event.currentTarget.value = resolvedNewValue.toString();
                        })}
                    />
                </div>
            );
        case "debug":
            return (
                <div
                    class="fix-scroll-lag"
                    style="width: -webkit-fill-available; height: -webkit-fill-available; padding: 10px; display: flex; flex-direction: column; overflow: auto;"
                >
                    <label for="settings_debug_showNativeFpsCounter" class="nsel ndrg" title="Whether or not to show the native FPS counter.">
                        <input
                            id="settings_debug_showNativeFpsCounter"
                            type="checkbox"
                            checked={config.showNativeFpsCounter}
                            onChange={(event: TargetedEvent<HTMLInputElement, Event>): void => {
                                config.showNativeFpsCounter = event.currentTarget.checked;
                            }}
                        />
                        Show Native FPS Counter (Requires Restart)
                    </label>
                    <br class="nsel ndrg" />
                    <label
                        for="settings_debug_enablePerfGraphs"
                        class="nsel ndrg"
                        title="Whether or not to enable the performance graphs.

They can be shown/hidden with Ctrl+F3+2, Ctrl+F3+3, and Ctrl+F3+4."
                    >
                        <input
                            id="settings_debug_enablePerfGraphs"
                            type="checkbox"
                            checked={config.enablePerfGraphs}
                            onChange={(event: TargetedEvent<HTMLInputElement, Event>): void => {
                                config.enablePerfGraphs = event.currentTarget.checked;
                            }}
                        />
                        Enable Performance Graphs (Requires Restart or Reload)
                    </label>
                    <br class="nsel ndrg" />
                    <label for="settings_debug_debugHUDDropShadow" class="nsel ndrg">
                        <input
                            id="settings_debug_debugHUDDropShadow"
                            type="checkbox"
                            checked={config.debugHUDDropShadow}
                            onChange={(event: TargetedEvent<HTMLInputElement, Event>): void => {
                                config.debugHUDDropShadow = event.currentTarget.checked;
                            }}
                        />
                        Debug HUD Drop Shadow
                    </label>
                    <br class="nsel ndrg" />
                    <label for="settings_debug_debugHUD" class="nsel ndrg">
                        Debug HUD
                    </label>
                    <select
                        id="settings_debug_debugHUD"
                        class="nsel ndrg"
                        onChange={(event: TargetedEvent<HTMLSelectElement, Event>): void => {
                            config.debugHUD = event.currentTarget.value as typeof config.debugHUD;
                        }}
                    >
                        <option value="none" selected={config.debugHUD === "none"}>
                            Off
                        </option>
                        <option value="top" selected={config.debugHUD === "top"}>
                            Top
                        </option>
                        <option value="basic" selected={config.debugHUD === "basic"}>
                            Basic
                        </option>
                        <option value="config" selected={config.debugHUD === "config"}>
                            Config
                        </option>
                        <option value="config_views" selected={config.debugHUD === "config_views"}>
                            Config (Views)
                        </option>
                        <option value="tab" selected={config.debugHUD === "tab"}>
                            Tab
                        </option>
                    </select>
                </div>
            );
        default:
            return (
                <Notice
                    title="Error"
                    subtitle="Something went wrong..."
                    detail={`Invalid settings tab: ${props.selectedTab as string}`}
                    image="generic_error"
                />
            );
    }
}

/**
 * Props for the {@link SettingsLeftSidebar} component.
 */
interface SettingsLeftSidebarProps {
    selectedTab: Observable<SettingsTab>;
}

/**
 * The left sidebar for the settings page.
 *
 * @param props The props for the component.
 * @returns The JSX element.
 */
function SettingsLeftSidebar(props: SettingsLeftSidebarProps): JSX.SpecificElement<"ul"> {
    let previousTab: SettingsTab = props.selectedTab.get();
    function onSubTabSwitch({ previousTab, newTab }: { previousTab: SettingsTab; newTab: SettingsTab }): void {
        $(`#settings_left_sidebar .sidebar_button[data-path-id=${previousTab}]`).removeClass("active");
        $(`#settings_left_sidebar .sidebar_button[data-path-id=${newTab}]`).addClass("active");
    }
    useEffect((): (() => void) => {
        $(`#settings_left_sidebar .sidebar_button[data-path-id=${previousTab}]`).addClass("active");
        const unsubscribeSelectedTabObserver: () => boolean = props.selectedTab.observe((selectedTab: SettingsTab): void => {
            if (previousTab === selectedTab) return;
            onSubTabSwitch({ previousTab, newTab: selectedTab });
            previousTab = selectedTab;
        });
        $("#settings_left_sidebar .sidebar_button").on("click", (event: JQuery.ClickEvent<HTMLElement, undefined, HTMLElement, HTMLElement>): void => {
            if (props.selectedTab.get() === (event.currentTarget.dataset.pathId as SettingsTab)) return;
            props.selectedTab.set(event.currentTarget.dataset.pathId as SettingsTab);
        });
        return (): void => {
            unsubscribeSelectedTabObserver();
        };
    }, []);
    interface Tab {
        icon: string;
        id: SettingsTab;
        name: string;
        resolution: [width: number, height: number];
        /**
         * @todo
         */
        submenu?: JSX.Element | undefined;
    }
    const tabs: Tab[] = (
        [
            {
                icon: "resource://images/ui/glyphs/dev_glyph_color.png",
                id: "general",
                name: "General",
                resolution: [14, 14],
            },
            {
                icon: "resource://images/ui/glyphs/video_glyph_color.png",
                id: "video",
                name: "Video",
                resolution: [15, 12],
            },
            {
                icon: "resource://images/ui/glyphs/sound_glyph_color.png",
                id: "audio",
                name: "Audio",
                resolution: [15, 12],
            },
            {
                icon: "resource://images/ui/glyphs/hidden_worlds_icon.png",
                id: "hidden_worlds",
                name: "Hidden Worlds",
                resolution: [16, 17],
            },
            {
                icon: "resource://images/ui/glyphs/Source.png",
                id: "integrations",
                name: "Integrations",
                resolution: [12, 12],
            },
            {
                icon: "resource://images/ui/glyphs/debug_glyph_color.png",
                id: "advanced",
                name: "Advanced",
                resolution: [15, 15],
            },
            {
                icon: "resource://images/ui/glyphs/debug_glyph_color.png",
                id: "debug",
                name: "Debug",
                resolution: [15, 15],
            },
            // props.tab.type === "world" && { icon: "resource://images/ui/glyphs/Add-Ons_Side-Nav_Icon_24x24.png", id: "packs", name: "Packs", resolution: 12 },
            // { icon: "resource://images/ui/glyphs/FriendsIcon.png", id: "players", name: "Players", resolution: 15 },
            // { icon: "resource://images/ui/glyphs/icon_panda.png", id: "entities", name: "Entities", resolution: 16 },
            // { icon: "resource://images/ui/glyphs/structure_block.png", id: "structures", name: "Structures", resolution: 16 },
            // { icon: "resource://images/ui/glyphs/world_glyph_color.png", id: "world", name: "World", resolution: 17 },
            // { icon: "resource://images/ui/glyphs/icon_map.png", id: "maps", name: "Maps", resolution: 16 },
            // { icon: "resource://images/ui/glyphs/Data-Empty.png", id: "dynamic-properties", name: "Dynamic Properties", resolution: 12 },
            // { icon: "resource://images/ui/glyphs/icon_best3.png", id: "scoreboards", name: "Scoreboards", resolution: 12 },
            // { icon: "resource://images/ui/glyphs/village_plains.png", id: "villages", name: "Villages", resolution: 8 },
            // { icon: "resource://images/ui/glyphs/realmPortalSmall.png", id: "portals", name: "Portals", resolution: 10 },
            // { icon: "resource://images/ui/glyphs/timer.png", id: "ticks", name: "Ticks", resolution: 11 },
            // { icon: "resource://images/ui/glyphs/timer.png", id: "ticking-areas", name: "Ticking Areas", resolution: 11 },
            // { icon: "resource://images/ui/glyphs/icon_wandering_trader.png", id: "schedulerwt", name: "SchedulerWT", resolution: 16 },
            // { icon: "resource://images/ui/glyphs/Folder-Closed.png", id: "view-files", name: "View Files", resolution: 12 },
            // { icon: "resource://images/ui/glyphs/flame_full_image.png", id: "fun", name: "Fun", resolution: 13 },
            // { icon: "resource://images/ui/glyphs/Source.png", id: "integrations", name: "Integrations", resolution: 12 },
        ] as const satisfies (Tab | false | undefined)[]
    ).filter((tab: Tab | false | undefined): tab is Tab => !!tab);
    return (
        <div
            class={settingsLeftSidebarVisible ? "active-nav" : ""}
            style="display: flex; flex-direction: column; height: 100%; width: 200px; overflow: hidden auto;"
            id="settings_left_sidebar"
        >
            {tabs.map((tab: Tab): JSX.SpecificElement<"div"> => {
                const maxHeightFromWidth: number = Math.floor(36 * (tab.resolution[1] / tab.resolution[0]));
                const maxHeightFromRes: number = 36 - (36 % tab.resolution[1]);
                const allowed: number = Math.min(maxHeightFromWidth, maxHeightFromRes);
                const finalHeight: number = allowed - (allowed % tab.resolution[1]);
                return (
                    <div
                        class="sidebar_button nsel"
                        data-path-id={tab.id}
                        // onMouseDown={(event: JSX.TargetedMouseEvent<HTMLDivElement>): void => {
                        //     if (event.currentTarget.hasAttribute("disabled")) return;
                        //     SoundEffects.popB();
                        // }}
                        style={{ paddingRight: "1px", lineHeight: "1em", textAlign: "left", flexShrink: 0 }}
                    >
                        <div style="display: inline-block; vertical-align: middle; width: 36px; height: 36px; text-align: center;">
                            <img
                                aria-hidden="true"
                                src={tab.icon}
                                class="nsel ndrg"
                                style={`display: inline-block; vertical-align: middle; width: auto; height: ${finalHeight}px; margin: ${
                                    (36 - finalHeight) / 2
                                }px 0;`}
                            />
                        </div>
                        {tab.name}
                    </div>
                );
            })}
        </div>
    );
}

/**
 * Props for the {@link MinecraftWorldFoldersOption} component.
 */
interface MinecraftWorldFoldersOptionProps {
    configOption: "minecraftDataFolders" | "extraMinecraftDataFolders" | "isolatedMinecraftWorldsFolders" | "extraIsolatedMinecraftWorldsFolders";
    selectDialogOptions: Required<Pick<Electron.OpenDialogOptions, "buttonLabel" | "message" | "title">>;
}

function MinecraftWorldFoldersOption(props: MinecraftWorldFoldersOptionProps): JSX.SpecificElement<"div"> {
    const worldFolderLocationsListContainerRef: RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
    let worldFolderLocations: string[] = config[props.configOption];
    function updateWorldFolderLocations(locations?: typeof worldFolderLocations): void {
        if (!worldFolderLocationsListContainerRef.current) return;
        worldFolderLocations = locations ?? config[props.configOption];
        // Array.from(worldFolderLocationsListContainerRef.current.children)
        //     .slice(worldFolderLocations.length)
        //     .forEach((child: Element): void => void child.remove());
        render(null, worldFolderLocationsListContainerRef.current);
        render(<WorldFolderLocationList locations={worldFolderLocations} />, worldFolderLocationsListContainerRef.current);
    }
    function appendWorldFolderLocation(location: string = ""): void {
        if (!worldFolderLocationsListContainerRef.current) return;
        worldFolderLocations = config[props.configOption];
        hydrate(<WorldFolderLocationList locations={[...worldFolderLocations, location]} />, worldFolderLocationsListContainerRef.current);
    }
    function WorldFolderLocationList(listProps: {
        locations?: typeof worldFolderLocations;
    }): JSX.SpecificElement<"div", JSX.HTMLAttributes<HTMLDivElement>, HTMLDivElement>[] {
        listProps.locations ??= worldFolderLocations;
        return listProps.locations.map((location: string, index: number): JSX.SpecificElement<"div"> => {
            const inputRef: RefObject<HTMLInputElement> = useRef<HTMLInputElement>(null);
            useEffect((): void => {
                if (inputRef.current) {
                    inputRef.current.addEventListener("change", (): void => {
                        if (!inputRef.current) return;
                        worldFolderLocations = config[props.configOption];
                        config[props.configOption] = [
                            ...worldFolderLocations.slice(0, index),
                            inputRef.current.value,
                            ...worldFolderLocations.slice(index + 1),
                        ];
                    });
                }
            });
            return (
                <div
                    style={{
                        display: "flex",
                        flexDirection: "row",
                    }}
                >
                    <input
                        ref={inputRef}
                        title="A folder path."
                        type="text"
                        class="form-control"
                        style={{
                            fontFamily: "monospace",
                            flexGrow: 1,
                        }}
                        value={location}
                        autoCapitalize="off"
                        autoComplete="off"
                        autoCorrect="off"
                        spellcheck={false}
                        inputMode="text"
                        required
                        aria-autocomplete="none"
                        onInput={(event: JSX.TargetedInputEvent<HTMLInputElement>): void => {
                            if (event.currentTarget.value.length === 0 || /[<>"|?]/.test(event.currentTarget.value)) {
                                event.currentTarget.style.color = "red";
                                event.currentTarget.style.borderColor = "red";
                            } else {
                                event.currentTarget.style.color = "";
                                event.currentTarget.style.borderColor = "";
                            }
                        }}
                    />
                    <button
                        type="button"
                        class="nsel"
                        title="Remove"
                        style={{ padding: "1px", aspectRatio: "1/1" }}
                        onClick={(event: JSX.TargetedMouseEvent<HTMLButtonElement>): void => {
                            if (event.currentTarget.disabled) return;
                            worldFolderLocations = config[props.configOption];
                            config[props.configOption] = [...worldFolderLocations.slice(0, index), ...worldFolderLocations.slice(index + 1)];
                        }}
                    >
                        <only_visible_on_themes light blue>
                            <img
                                width="24"
                                height="24"
                                src="resource://images/ui/glyphs/delete.png"
                                class="nsel ndrg"
                                aria-hidden="true"
                                style={{
                                    imageRendering: "pixelated",
                                    filter: "invert()",
                                    width: "24px",
                                    height: "24px",
                                }}
                            ></img>
                        </only_visible_on_themes>
                        <only_visible_on_themes dark>
                            <img
                                width="24"
                                height="24"
                                src="resource://images/ui/glyphs/delete.png"
                                class="nsel ndrg"
                                aria-hidden="true"
                                style={{
                                    imageRendering: "pixelated",
                                    filter: "invert()", // TEMP: This is just until proper styling is added to these settings.
                                    width: "24px",
                                    height: "24px",
                                }}
                            ></img>
                        </only_visible_on_themes>
                    </button>
                </div>
            );
        });
    }
    useEffect((): (() => void) => {
        config.on(`settingChanged:${props.configOption}`, updateWorldFolderLocations);
        return (): void => {
            config.off(`settingChanged:${props.configOption}`, updateWorldFolderLocations);
            if (worldFolderLocationsListContainerRef.current) render(null, worldFolderLocationsListContainerRef.current);
        };
    });
    return (
        <div
            style={{
                display: "flex",
                flexDirection: "column",
            }}
        >
            <div
                ref={worldFolderLocationsListContainerRef}
                style={{
                    display: "flex",
                    flexDirection: "column",
                }}
            >
                <WorldFolderLocationList />
            </div>
            <div style={{ display: "flex", flexDirection: "row", alignItems: "center" }}>
                <button
                    type="button"
                    style={{ flexGrow: 1 }}
                    onClick={(event: JSX.TargetedMouseEvent<HTMLButtonElement>): void => {
                        if (event.currentTarget.disabled) return;
                        appendWorldFolderLocation();
                    }}
                >
                    Add Folder
                </button>
                <button
                    type="button"
                    style={{ flexGrow: 1 }}
                    onClick={async (event: JSX.TargetedMouseEvent<HTMLButtonElement>): Promise<void> => {
                        if (event.currentTarget.disabled) return;
                        const result: OpenDialogReturnValue = await dialog.showOpenDialog({
                            properties: ["openDirectory", "multiSelections", "treatPackageAsDirectory", "showHiddenFiles"],
                            buttonLabel: props.selectDialogOptions.buttonLabel,
                            message: props.selectDialogOptions.message,
                            title: props.selectDialogOptions.title,
                        });
                        if (result.canceled) return;
                        switch (props.configOption) {
                            case "minecraftDataFolders":
                            case "extraMinecraftDataFolders": {
                                const validPaths: string[] = [];
                                const invalidPaths: string[] = [];
                                for (const filePath of result.filePaths) {
                                    if (
                                        (existsSync(path.join(filePath, "minecraftWorlds")) &&
                                            statSync(path.join(filePath, "minecraftWorlds")).isDirectory()) ||
                                        (existsSync(path.join(filePath, "worlds")) && statSync(path.join(filePath, "worlds")).isDirectory())
                                    ) {
                                        validPaths.push(filePath);
                                    } else {
                                        invalidPaths.push(filePath);
                                    }
                                }
                                if (invalidPaths.length) {
                                    const warningResult: Electron.MessageBoxReturnValue = await dialog.showMessageBox(getCurrentWindow(), {
                                        type: "warning",
                                        title: "Invalid Paths",
                                        message: `The following paths do not contain a "minecraftWorlds" or "worlds" folder, would you like to add them anyway?:\n\n${invalidPaths.join("\n")}`,
                                        detail: `Please select the folder containing the minecraftWorlds or worlds folder. If your worlds are in a folder with a name other than "minecraftWorlds" or "worlds", please add that folder to the ${props.configOption === "extraMinecraftDataFolders" ? "extra " : ""}isolated Minecraft data folders list instead.`,
                                        buttons: ["Add Anyway", ...(validPaths.length ? ["Add Valid Paths Only"] : []), "Cancel"],
                                        noLink: true,
                                    });
                                    switch (warningResult.response) {
                                        case 0:
                                            config[props.configOption] = config[props.configOption].concat(result.filePaths);
                                            return;
                                        case 0 + +!!validPaths.length:
                                            config[props.configOption] = config[props.configOption].concat(validPaths);
                                            return;
                                        case 1 + +!!validPaths.length:
                                        default:
                                            return;
                                    }
                                }
                                config[props.configOption] = config[props.configOption].concat(result.filePaths);
                                return;
                            }
                            case "isolatedMinecraftWorldsFolders":
                            case "extraIsolatedMinecraftWorldsFolders": {
                                const validPaths: string[] = [];
                                const invalidPaths: string[] = [];
                                for (const filePath of result.filePaths) {
                                    if (
                                        (existsSync(path.join(filePath, "minecraftWorlds")) &&
                                            statSync(path.join(filePath, "minecraftWorlds")).isDirectory() &&
                                            readdirSync(path.join(filePath, "minecraftWorlds"), { withFileTypes: true }).some(
                                                (item: Dirent<string>): boolean =>
                                                    item.isDirectory() && existsSync(path.join(filePath, "minecraftWorlds", item.name, "level.dat"))
                                            )) ||
                                        (existsSync(path.join(filePath, "worlds")) &&
                                            statSync(path.join(filePath, "worlds")).isDirectory() &&
                                            readdirSync(path.join(filePath, "worlds"), { withFileTypes: true }).some(
                                                (item: Dirent<string>): boolean =>
                                                    item.isDirectory() && existsSync(path.join(filePath, "worlds", item.name, "level.dat"))
                                            ))
                                    ) {
                                        invalidPaths.push(filePath);
                                    } else {
                                        validPaths.push(filePath);
                                    }
                                }
                                if (invalidPaths.length) {
                                    const warningResult: Electron.MessageBoxReturnValue = await dialog.showMessageBox(getCurrentWindow(), {
                                        type: "warning",
                                        title: "Possibly Invalid Paths",
                                        message: `The following paths appear to be the paths containing the "minecraftWorlds" or "worlds" folder that contains your Minecraft worlds, the isolated lists are for the folders that directly contain the world folders, would you like to add them anyway?:\n\n${invalidPaths.join("\n")}`,
                                        detail: `Please select the folder containing the actual world folders. If these folders are the containers of "minecraftWorlds" or "worlds" folders, please add these folders to the ${props.configOption === "extraIsolatedMinecraftWorldsFolders" ? "extra " : ""}Minecraft data folders list instead.`,
                                        buttons: ["Add Anyway", ...(validPaths.length ? ["Add Valid Paths Only"] : []), "Cancel"],
                                        noLink: true,
                                    });
                                    switch (warningResult.response) {
                                        case 0:
                                            config[props.configOption] = config[props.configOption].concat(result.filePaths);
                                            return;
                                        case 0 + +!!validPaths.length:
                                            config[props.configOption] = config[props.configOption].concat(validPaths);
                                            return;
                                        case 1 + +!!validPaths.length:
                                        default:
                                            return;
                                    }
                                }
                                config[props.configOption] = config[props.configOption].concat(result.filePaths);
                                return;
                            }
                            default:
                                throw new Error(`Unknown config option: ${props.configOption as string}`);
                        }
                    }}
                >
                    Select Folders
                </button>
                <button
                    type="button"
                    style={{ flexGrow: 1 }}
                    onClick={(event: JSX.TargetedMouseEvent<HTMLButtonElement>): void => {
                        if (event.currentTarget.disabled) return;
                        config[props.configOption] = undefined;
                    }}
                >
                    Reset
                </button>
            </div>
        </div>
    );
}
