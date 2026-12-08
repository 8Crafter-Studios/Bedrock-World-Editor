/* eslint-disable @typescript-eslint/no-unnecessary-qualifier, @typescript-eslint/no-redundant-type-constituents */
/**
 * src/utils/config.ts
 *
 * @module
 * @description A file containing the config class, which is used to store and retrieve app settings.
 * @supports Main, Preload, Renderer
 */
import { existsSync, mkdirSync, readFileSync, Stats, watchFile, writeFileSync } from "node:fs";
import { glob } from "glob";
import path from "node:path";
// import os from "node:os";
import { APP_DATA_FOLDER_PATH } from "./URLs";
import process from "node:process";
import { EventEmitter } from "node:events";
import "../init/JSONB.ts";
import semver from "semver";
const nativeTheme =
    process.type === "browser" ?
        (require("electron") as typeof import("electron")).nativeTheme
    :   (require("@electron/remote") as typeof import("@electron/remote")).nativeTheme;

namespace exports {
    export const volumeCategories: ["master", "ui"] = ["master", "ui"];
    export const volumeCategoryDisplayMapping = {
        master: "Master",
        ui: "UI",
    } as const satisfies { [category in (typeof volumeCategories)[number]]: string };
    type VolumeConfigBase = { [category in (typeof volumeCategories)[number]]: number };
    type ViewsConfigBase = { [category in TabManagerTabGenericSubTabID]: object };
    type ConfigEventMap_SettingChangedEvents = {
        /**
         * Emitted when the corresponding setting is changed.
         */
        [key in PropertyPathsWithoutOuterContainingProperties<ConfigJSON> as `settingChanged:${Join<key, ".">}`]: [
            value: GetPropertyValueAtPath<ConfigJSON, key>,
        ];
    };
    /**
     * Events emitted by the config class.
     */
    export interface ConfigEventMap extends ConfigEventMap_SettingChangedEvents {
        /**
         * Emitted when the config is updated.
         */
        configUpdated: [data: ConfigJSON];
        /**
         * Emitted when a setting is changed.
         */
        settingChanged: {
            [key in PropertyPathsWithoutOuterContainingProperties<ConfigJSON> as Join<key, ".">]: [
                key: Join<key, ".">,
                value: GetPropertyValueAtPath<ConfigJSON, key>,
            ];
        }[Join<PropertyPathsWithoutOuterContainingProperties<ConfigJSON>, ".">];
    }
    // OPTIMIZE: These types are EXTREMELY slow and laggy, and make the TypeScript language service unbearably slow whenever this file is open.
    type GetBaseJSONTypeOfConfig_Inner<T extends Config | SubConfigValueTypes> = Omit<
        ExcludeMethods<ExcludeReadonlyProps<T>>,
        "constructor" | keyof EventEmitter
    >;
    type GetBaseJSONTypeOfConfig<T extends Config | SubConfigValueTypes, P extends boolean = false> =
        P extends true ? PartialWU<GetBaseJSONTypeOfConfig_Inner<T>> : GetBaseJSONTypeOfConfig_Inner<T>;
    type GetSubConfigJSONTypeOfConfig_Inner<T extends Config | SubConfigValueTypes, P extends boolean = false> = Mutable<{
        [key in Exclude<keyof T, symbol> as T[key] extends SubConfigValueTypes ? key : never]: key extends symbol ? never
        : T[key] extends SubConfigValueTypes ? GetJSONTypeOfConfig<T[key], P>
        : never;
    }>;
    type GetSubConfigJSONTypeOfConfig<T extends Config | SubConfigValueTypes, P extends boolean = false> =
        P extends true ? PartialWU<GetSubConfigJSONTypeOfConfig_Inner<T, P>> : GetSubConfigJSONTypeOfConfig_Inner<T>;
    // type GetJSONTypeOfConfigA<T extends Config | SubConfigValueTypes, P extends boolean = false> = {
    //     [key in Exclude<NonNullable<keyof GetBaseJSONTypeOfConfig<T, false>>, symbol>]: GetBaseJSONTypeOfConfig<T, P>[key];
    // } & {
    //     [key in Exclude<NonNullable<keyof GetSubConfigJSONTypeOfConfig<T, false>>, symbol>]: key extends symbol ? never
    //     : T[key] extends SubConfigValueTypes ? GetJSONTypeOfConfig<T[key], P>
    //     : never;
    // };
    // type GetJSONTypeOfConfigB<T extends Config | SubConfigValueTypes, P extends boolean = false> =
    //     P extends true ? PartialWU<MergeObjectTypes<GetJSONTypeOfConfigA<T, P>>> : MergeObjectTypes<GetJSONTypeOfConfigA<T, P>>;

    type GetJSONTypeOfConfigInner<T extends Config | SubConfigValueTypes, P extends boolean = false> = {
        [key in Exclude<NonNullable<keyof GetBaseJSONTypeOfConfig<T, false> | keyof GetSubConfigJSONTypeOfConfig<T, false>>, symbol> as T[key] extends never ?
            never
        :   key]: key extends keyof GetSubConfigJSONTypeOfConfig<T> ?
            T[key] extends SubConfigValueTypes ?
                GetJSONTypeOfConfig<T[key], P>
            :   never
        : key extends keyof GetBaseJSONTypeOfConfig<T, false> ? GetBaseJSONTypeOfConfig<T, P>[key]
        : never;
    };
    type GetJSONTypeOfConfig<T extends Config | SubConfigValueTypes, P extends boolean = false> =
        P extends true ? PartialWU<GetJSONTypeOfConfigInner<T, P>> : GetJSONTypeOfConfigInner<T>;
    // type ConfigJSONBase<P extends boolean = false> = GetBaseJSONTypeOfConfig<Config, P>;
    // type ConfigJSONSubConfigs<P extends boolean = false> =
    //     P extends true ?
    //         PartialWU<
    //             Mutable<{
    //                 [key in keyof Config as key extends symbol ? never
    //                 : Config[key] extends SubConfigValueTypes ? key
    //                 : never]: Config[key];
    //             }>
    //         >
    //     :   Mutable<{
    //             [key in keyof Config as key extends symbol ? never
    //             : Config[key] extends SubConfigValueTypes ? key
    //             : never]: Config[key];
    //         }>;
    export type ConfigJSON<P extends boolean = false> = GetJSONTypeOfConfig<Config, P>;
    function _cullUndefinedProperties<T extends { [key: PropertyKey]: unknown }>(
        obj: T
    ): { [key in keyof T as undefined extends T[key] ? never : key]: Exclude<T[key], undefined> } {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-return
        return Object.fromEntries(Object.entries(obj).filter(([_key, value]: [key: string, value: unknown]): boolean => value !== undefined)) as any;
    }
    type DeepSubConfigKeyStructureOfConfig<T extends Config | SubConfigValueTypes> = OmitNeverValueKeys<{
        [key in keyof T as key extends symbol ? never
        : T[key] extends SubConfigValueTypes ? key
        : never]: T[key] extends never ? never
        : T[key] extends SubConfigValueTypes ? DeepSubConfigKeyStructureOfConfig<T[key]>
        : never;
    }>;
    export const subConfigKeyStructure = {
        volume: {},
        views: {
            players: {
                modeSettings: {
                    simple: {},
                    raw: {
                        sections: {
                            client: {},
                            server: {},
                        },
                    },
                },
            },
            entities: {
                modeSettings: {
                    simple: {},
                },
            },
            maps: {
                modeSettings: {
                    simple: {},
                },
            },
            ticks: {
                modeSettings: {
                    simple: {
                        sections: {
                            randomTicks: {},
                            pendingTicks: {},
                        },
                    },
                },
            },
            tickingAreas: {
                modeSettings: {
                    simple: {},
                },
            },
            structures: {
                modeSettings: {
                    simple: {},
                },
            },
            packs: {
                modeSettings: {
                    active: {
                        sections: {
                            resourcePacks: {},
                            behaviorPacks: {},
                        },
                    },
                    inactive: {
                        sections: {
                            resourcePacks: {},
                            behaviorPacks: {},
                        },
                    },
                },
            },
            world: {
                modeSettings: {
                    "3D": {},
                    "2D": {},
                    block: {},
                    search: {},
                },
            },
            viewFiles: {
                modeSettings: {
                    leveldb: {},
                    files: {},
                },
            },
        },
    } as const satisfies DeepSubConfigKeyStructureOfConfig<Config>;
    /**
     * A class for managing the config file.
     */
    class Config extends EventEmitter<ConfigEventMap> {
        /**
         * The default values for the config file.
         */
        public static readonly defaults = Object.freeze({
            minecraftDataFolders: [
                // ======== UWP (Windows) ========
                // Minecraft for Windows
                "%localappdata%/Packages/Microsoft.MinecraftUWP_8wekyb3d8bbwe/LocalState/games/com.mojang",
                // Minecraft Preview
                "%localappdata%/Packages/Microsoft.MinecraftWindowsBeta_8wekyb3d8bbwe/LocalState/games/com.mojang",
                // Minecraft Education
                "%localappdata%/Packages/Microsoft.MinecraftEducationEdition_8wekyb3d8bbwe/LocalState/games/com.mojang",
                // Minecraft Education Preview
                "%localappdata%/Packages/Microsoft.MinecraftEducationPreview_8wekyb3d8bbwe/LocalState/games/com.mojang",

                // ======== GDK (Windows) ========
                // Minecraft for Windows
                "%appdata%/Minecraft Bedrock/Users/*/games/com.mojang",
                "%appdata%/Minecraft Bedrock/games/com.mojang",
                // Minecraft Preview
                "%appdata%/Minecraft Bedrock Preview/Users/*/games/com.mojang",
                "%appdata%/Minecraft Bedrock Preview/games/com.mojang",
                // Minecraft Education
                "%appdata%/Minecraft Education Edition/Users/*/games/com.mojang",
                "%appdata%/Minecraft Education Edition/games/com.mojang",
                // There is no GDK version of Minecraft Education Preview yet.

                // ======== Other (Windows) ========
                // Minecraft China
                "%appdata%/MinecraftPE_Netease",

                // ======== Other Platforms ========
                // Minecraft Education and Minecraft Education Beta (macOS)
                "Home/Library/Application Support/minecraftpe/games/com.mojang",

                // ======== Custom Launchers ========
                // MCPELauncher (Linux/macOS)
                "Home/.var/app/io.mrarm.mcpelauncher/data/mcpelauncher/games/com.mojang",
                "Home/.local/share/mcpelauncher/games/com.mojang",
                "Home/Library/Application Support/mcpelauncher/games/com.mojang",
                // LeviLauncher (Windows)
                "%appdata%/levilauncher.exe/versions/*/Minecraft Bedrock/Users/*/games/com.mojang",
                "%appdata%/levilauncher.exe/versions/*/Minecraft Bedrock Preview/Users/*/games/com.mojang",
                "%appdata%/levilauncher.exe/versions/*/Minecraft Bedrock/games/com.mojang",
                "%appdata%/levilauncher.exe/versions/*/Minecraft Bedrock Preview/games/com.mojang",
                "%localappdata%/LeviLauncher/Instances/*/Minecraft Bedrock/Users/*/games/com.mojang",
                "%localappdata%/LeviLauncher/Instances/*/Minecraft Bedrock Preview/Users/*/games/com.mojang",
                "%localappdata%/LeviLauncher/Instances/*/Minecraft Bedrock/games/com.mojang",
                "%localappdata%/LeviLauncher/Instances/*/Minecraft Bedrock Preview/games/com.mojang",
                // LeviLauncher (macOS)
                "Home/Library/Application Support/LeviLauncher/Runtimes/MetalSharp/prefix/drive_c/users/*/AppData/Roaming/Minecraft Bedrock/Users/*/games/com.mojang",
                "Home/Library/Application Support/LeviLauncher/Runtimes/MetalSharp/prefix/drive_c/users/*/AppData/Roaming/Minecraft Bedrock/games/com.mojang",
                "Home/Library/Application Support/LeviLauncher/Runtimes/MetalSharp/prefix/drive_c/users/*/AppData/Roaming/Minecraft Bedrock Preview/Users/*/games/com.mojang",
                "Home/Library/Application Support/LeviLauncher/Runtimes/MetalSharp/prefix/drive_c/users/*/AppData/Roaming/Minecraft Bedrock Preview/games/com.mojang",
                "Home/Library/Application Support/LeviLauncher/Instances/*/Minecraft Bedrock/Users/*/games/com.mojang",
                "Home/Library/Application Support/LeviLauncher/Instances/*/Minecraft Bedrock/games/com.mojang",
                "Home/Library/Application Support/LeviLauncher/Instances/*/Minecraft Bedrock Preview/Users/*/games/com.mojang",
                "Home/Library/Application Support/LeviLauncher/Instances/*/Minecraft Bedrock Preview/games/com.mojang",
                // LeviLauncher Misconfigured (macOS) (early versions of LeviLauncher for macOS had the in-launcher content manager misconfigured to use these paths for non-isolated instances)
                // REVIEW: Decide whether to include these or not (make sure to add them to the config version updater if it is decided to add them).
                // "Home/Library/Application Support/Minecraft Bedrock/Users/*/games/com.mojang",
                // "Home/Library/Application Support/Minecraft Bedrock/games/com.mojang",
                // "Home/Library/Application Support/Minecraft Bedrock Preview/Users/*/games/com.mojang",
                // "Home/Library/Application Support/Minecraft Bedrock Preview/games/com.mojang",
                // PlayCover (macOS)
                "Home/Library/Containers/com.mojang.minecraftpe/Data/Documents/games/com.mojang",
                "Home/Library/Containers/com.mojang.minecraftpreview/Data/Documents/games/com.mojang",
                // BedrockOnLinux (Linux/macOS)
                // REVIEW: Make sure macOS doesn't have this in a different path.
                "Home/.local/share/bedrock-on-linux/compatdata/pfx/drive_c/users/steamuser/AppData/Roaming/Minecraft Bedrock/Users/*/games/com.mojang",
                "Home/.local/share/bedrock-on-linux/compatdata/pfx/drive_c/users/steamuser/AppData/Roaming/Minecraft Bedrock/games/com.mojang",
                "Home/.local/share/bedrock-on-linux/compatdata/pfx/drive_c/users/steamuser/AppData/Roaming/Minecraft Bedrock Preview/Users/*/games/com.mojang",
                "Home/.local/share/bedrock-on-linux/compatdata/pfx/drive_c/users/steamuser/AppData/Roaming/Minecraft Bedrock Preview/games/com.mojang",
            ],
            isolatedMinecraftWorldsFolders: [],
            extraMinecraftDataFolders: [
                // ======== Custom Launchers ========
                // Bedrock Launcher (UWP) (Windows)
                "%appdata%/.minecraft_bedrock/installations/*/packageData",
                "%appdata%/.minecraft_bedrock/installations/*/*/packageData",

                // ================ Mounted Volumes ================

                // ======== UWP (Windows Volumes) ========
                // Minecraft for Windows
                "/Volumes/*/Users/*/AppData/Local/Packages/Microsoft.MinecraftUWP_8wekyb3d8bbwe/LocalState/games/com.mojang",
                "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Local/Packages/Microsoft.MinecraftUWP_8wekyb3d8bbwe/LocalState/games/com.mojang",
                // Minecraft Preview
                "/Volumes/*/Users/*/AppData/Local/Packages/Microsoft.MinecraftWindowsBeta_8wekyb3d8bbwe/LocalState/games/com.mojang",
                "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Local/Packages/Microsoft.MinecraftWindowsBeta_8wekyb3d8bbwe/LocalState/games/com.mojang",
                // Minecraft Education
                "/Volumes/*/Users/*/AppData/Local/Packages/Microsoft.MinecraftEducationEdition_8wekyb3d8bbwe/LocalState/games/com.mojang",
                "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Local/Packages/Microsoft.MinecraftEducationEdition_8wekyb3d8bbwe/LocalState/games/com.mojang",
                // Minecraft Education Preview
                "/Volumes/*/Users/*/AppData/Local/Packages/Microsoft.MinecraftEducationPreview_8wekyb3d8bbwe/LocalState/games/com.mojang",
                "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Local/Packages/Microsoft.MinecraftEducationPreview_8wekyb3d8bbwe/LocalState/games/com.mojang",

                // ======== GDK (Windows) ========
                // Minecraft for Windows
                "/Volumes/*/Users/*/AppData/Roaming/Minecraft Bedrock/Users/*/games/com.mojang",
                "/Volumes/*/Users/*/AppData/Roaming/Minecraft Bedrock/games/com.mojang",
                "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Roaming/Minecraft Bedrock/Users/*/games/com.mojang",
                "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Roaming/Minecraft Bedrock/games/com.mojang",
                // Minecraft Preview
                "/Volumes/*/Users/*/AppData/Roaming/Minecraft Bedrock Preview/Users/*/games/com.mojang",
                "/Volumes/*/Users/*/AppData/Roaming/Minecraft Bedrock Preview/games/com.mojang",
                "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Roaming/Minecraft Bedrock Preview/Users/*/games/com.mojang",
                "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Roaming/Minecraft Bedrock Preview/games/com.mojang",
                // Minecraft Education
                "/Volumes/*/Users/*/AppData/Roaming/Minecraft Education Edition/Users/*/games/com.mojang",
                "/Volumes/*/Users/*/AppData/Roaming/Minecraft Education Edition/games/com.mojang",
                "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Roaming/Minecraft Education Edition/Users/*/games/com.mojang",
                "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Roaming/Minecraft Education Edition/games/com.mojang",
                // There is no GDK version of Minecraft Education Preview yet.

                // ======== Other (Windows) ========
                // Minecraft China
                "/Volumes/*/Users/*/AppData/Roaming/MinecraftPE_Netease",
                "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Roaming/MinecraftPE_Netease",

                // ======== Other Platforms ========
                // All Minecraft Editions (iOS (mounted))
                "/Volumes/*/games/com.mojang",
                "/Volumes/*/Documents/games/com.mojang",
                "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/games/com.mojang",
                "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Documents/games/com.mojang",

                // ======== Custom Launchers ========
                // LeviLauncher (Windows)
                "/Volumes/*/Users/*/AppData/Roaming/levilauncher.exe/versions/*/Minecraft Bedrock/Users/*/games/com.mojang",
                "/Volumes/*/Users/*/AppData/Roaming/levilauncher.exe/versions/*/Minecraft Bedrock Preview/Users/*/games/com.mojang",
                "/Volumes/*/Users/*/AppData/Roaming/levilauncher.exe/versions/*/Minecraft Bedrock/games/com.mojang",
                "/Volumes/*/Users/*/AppData/Roaming/levilauncher.exe/versions/*/Minecraft Bedrock Preview/games/com.mojang",
                "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Roaming/levilauncher.exe/versions/*/Minecraft Bedrock/Users/*/games/com.mojang",
                "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Roaming/levilauncher.exe/versions/*/Minecraft Bedrock Preview/Users/*/games/com.mojang",
                "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Roaming/levilauncher.exe/versions/*/Minecraft Bedrock/games/com.mojang",
                "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Roaming/levilauncher.exe/versions/*/Minecraft Bedrock Preview/games/com.mojang",
                "/Volumes/*/Users/*/AppData/Local/LeviLauncher/Instances/*/Minecraft Bedrock/Users/*/games/com.mojang",
                "/Volumes/*/Users/*/AppData/Local/LeviLauncher/Instances/*/Minecraft Bedrock Preview/Users/*/games/com.mojang",
                "/Volumes/*/Users/*/AppData/Local/LeviLauncher/Instances/*/Minecraft Bedrock/games/com.mojang",
                "/Volumes/*/Users/*/AppData/Local/LeviLauncher/Instances/*/Minecraft Bedrock Preview/games/com.mojang",
                "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Local/LeviLauncher/Instances/*/Minecraft Bedrock/Users/*/games/com.mojang",
                "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Local/LeviLauncher/Instances/*/Minecraft Bedrock Preview/Users/*/games/com.mojang",
                "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Local/LeviLauncher/Instances/*/Minecraft Bedrock/games/com.mojang",
                "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Local/LeviLauncher/Instances/*/Minecraft Bedrock Preview/games/com.mojang",
            ],
            extraIsolatedMinecraftWorldsFolders: [],
            enabledAutoApplyIntegrations: [],
            disabledAutoApplyIntegrations: [],
            hiddenIntegrations: [],
            shownDialogs: [],
            attemptToKeepCurrentConfigWhenUpdatingVersion: false,
            GUIScale: 0,
            GUIScaleOverride: null,
            theme: "auto",
            debugHUD: "none",
            debugHUDDropShadow: false,
            fileSizeUnits: "binary",
            quitOnCloseAllWindows: false,
            showWorldSizesOnWorldList: false,
            showWorldStorageVersionsOnWorldList: false,
            useAsyncModeInEntryViews: "auto",
            asyncModeEntryThreshold: 2_500,
            asyncModeTotalKeyCountThreshold: 5_000_000,
            noLookupEntityDimensionDigestKeyThreshold: 100_000,
            nodeEditorValueOutOfBoundsAction: "clamp",
            disableFrameRateLimit: false,
            showNativeFpsCounter: false,
            enablePerfGraphs: false,
            volume: { master: 100, ui: 100 },
            views: {
                players: {
                    mode: "simple",
                    modeSettings: {
                        simple: {
                            columns: ["Name", "UUID", "Permissions"],
                        },
                        raw: {
                            sections: {
                                client: {
                                    columns: ["DBKey", "Name", "MsaId", "SelfSignedId", "ServerId"],
                                },
                                server: {
                                    columns: ["DBKey", "ClientId", "Name", "UUID", "Permissions", "Location", "Rotation", "Spawn", "GameMode", "Level"],
                                },
                            },
                            searchMode: "server",
                        },
                    },
                },
                entities: {
                    mode: "simple",
                    modeSettings: {
                        simple: {
                            columns: ["DBKey", "TypeID", "UUID", "Name", "Location", "Rotation"],
                        },
                    },
                },
                maps: {
                    mode: "simple",
                    modeSettings: {
                        simple: {
                            columns: ["Preview", "DBKey", "ID", "Locked", "Scale", "FullyExplored", "Location", "Height", "ParentMapID"],
                        },
                    },
                },
                ticks: {
                    mode: "simple",
                    modeSettings: {
                        simple: {
                            sections: {
                                randomTicks: {
                                    columns: ["DBKey", "CurrentTick", "TickCount"],
                                },
                                pendingTicks: {
                                    columns: ["DBKey", "CurrentTick", "TickCount"],
                                },
                            },
                        },
                    },
                },
                tickingAreas: {
                    mode: "simple",
                    modeSettings: {
                        simple: {
                            columns: ["DBKey", "Name", "Dimension", "From", "To", "IsCircle", "EntityID", "MaxDistToPlayers"],
                        },
                    },
                },
                structures: {
                    mode: "simple",
                    modeSettings: {
                        simple: {
                            columns: ["DBKey", "ID", "Size", "Entities", "BlockEntities", "WorldOrigin"],
                        },
                    },
                },
                packs: {
                    mode: "active",
                    modeSettings: {
                        active: {
                            sections: {
                                resourcePacks: {
                                    columns: ["Icon", "UUID", "Version", "Name", "Dependencies", "StorageLocation"],
                                },
                                behaviorPacks: {
                                    columns: ["Icon", "UUID", "Version", "Name", "Dependencies", "StorageLocation"],
                                },
                            },
                        },
                        inactive: {
                            sections: {
                                resourcePacks: {
                                    columns: ["Icon", "UUID", "Version", "Name", "Dependencies", "StorageLocation"],
                                },
                                behaviorPacks: {
                                    columns: ["Icon", "UUID", "Version", "Name", "Dependencies", "StorageLocation"],
                                },
                            },
                        },
                    },
                },
                world: {
                    mode: "2D",
                    modeSettings: {
                        "3D": {},
                        "2D": {
                            parallelizeImageBitmapCreation: true,
                            maxParallelImageBitmapCreations: 128,
                            parallelizeChunkLoading: true,
                            maxParallelLoadingChunks: 32,
                            maxParallelChunkDeletions: 2,
                            checkCachedDBKeysForBiomeDataKeysIfAvailable: true,
                            useData3DHeightmapForSurfaceBiomePosition: false,
                            useGrassTintColorInsteadOfBiomeColorForOldChunkFormats: false,
                            defaultMapScale: 48,
                            minMapScale: 8,
                            maxMapScale: 768,
                            applyNetherScaleToCoordinatesWhenSwitchingToOrFromNether: true,
                            mapGoToPositionAnimationDuration: 500,
                            heightMapMode: "difference",
                            heightMapDifferenceModeStrength: 0.1,
                            heightMapDifferenceModeMinTint: 0.2,
                            heightMapDifferenceModeMaxTint: 1.8,
                            showChunkDeletionWarnings: true,
                            showHeightmapDefault: true,
                            showGridDefault: 8,
                        },
                        block: {},
                        search: {},
                    },
                },
                viewFiles: {
                    mode: "leveldb",
                    modeSettings: {
                        leveldb: {
                            columns: ["DBKey", "ContentType"],
                        },
                        files: {
                            columns: ["FilePath", "ContentType"],
                        },
                    },
                },
            },
            autoUpdateEnabled: true,
            locale: "auto",
            version: VERSION_FULL,
        } as const satisfies ConfigJSON);
        /**
         * The currently loaded data from the config file.
         */
        #currentlyLoadedData: ConfigJSON = this.readConfigFile();
        public constructor(options?: ConstructorParameters<typeof EventEmitter>[0]) {
            super(options);
            this.readConfigFile();
            watchFile(path.join(APP_DATA_FOLDER_PATH, "./config.json"), (current: Stats, previous: Stats): void => {
                if (current.mtimeMs !== previous.mtimeMs) {
                    this.#currentlyLoadedData = this.readConfigFile() ?? this.#currentlyLoadedData;
                }
            });
            this.handleConfigVersionUpdate();
        }
        /**
         * Updates the config when the app is updated.
         */
        public handleConfigVersionUpdate(): void {
            const currentConfigVersion: string = this.version;
            if (semver.satisfies(currentConfigVersion, "< 1.0.0-beta.9", { includePrerelease: true })) {
                const currentMinecraftDataFolders: string[] = this.minecraftDataFolders;
                const originalLength: number = currentMinecraftDataFolders.length;
                if (!currentMinecraftDataFolders.includes("%appdata%/Minecraft Bedrock Preview/Users/*/games/com.mojang")) {
                    currentMinecraftDataFolders.push("%appdata%/Minecraft Bedrock Preview/Users/*/games/com.mojang");
                }
                if (!currentMinecraftDataFolders.includes("%appdata%/Minecraft Bedrock Preview/games/com.mojang")) {
                    currentMinecraftDataFolders.push("%appdata%/Minecraft Bedrock Preview/games/com.mojang");
                }
                if (currentMinecraftDataFolders.length !== originalLength) this.minecraftDataFolders = currentMinecraftDataFolders;
            }
            if (semver.satisfies(currentConfigVersion, "< 1.0.0-beta.12", { includePrerelease: true })) {
                const currentMinecraftDataFolders: string[] = this.minecraftDataFolders;
                const originalItems: string[] = [...currentMinecraftDataFolders];
                if (currentMinecraftDataFolders.includes("%AppData%/Minecraft Bedrock Preview/Users/*/games/com.mojang")) {
                    currentMinecraftDataFolders.splice(
                        currentMinecraftDataFolders.indexOf("%AppData%/Minecraft Bedrock Preview/Users/*/games/com.mojang"),
                        1,
                        ...(currentMinecraftDataFolders.includes("%appdata%/Minecraft Bedrock Preview/Users/*/games/com.mojang") ?
                            []
                        :   ["%appdata%/Minecraft Bedrock Preview/Users/*/games/com.mojang"])
                    );
                }
                if (currentMinecraftDataFolders.includes("%AppData%/Minecraft Bedrock Preview/games/com.mojang")) {
                    currentMinecraftDataFolders.splice(
                        currentMinecraftDataFolders.indexOf("%AppData%/Minecraft Bedrock Preview/games/com.mojang"),
                        1,
                        ...(currentMinecraftDataFolders.includes("%appdata%/Minecraft Bedrock Preview/games/com.mojang") ?
                            []
                        :   ["%appdata%/Minecraft Bedrock Preview/games/com.mojang"])
                    );
                }
                if (
                    currentMinecraftDataFolders.length !== originalItems.length ||
                    currentMinecraftDataFolders.some((v: string, i: number): boolean => v !== originalItems[i])
                ) {
                    this.minecraftDataFolders = currentMinecraftDataFolders;
                }
            }
            if (semver.satisfies(currentConfigVersion, "< 1.0.0-beta.14", { includePrerelease: true })) {
                const currentMinecraftDataFolders: string[] = this.minecraftDataFolders;
                const originalLength: number = currentMinecraftDataFolders.length;
                if (!currentMinecraftDataFolders.includes("%appdata%/Minecraft Bedrock/Users/*/games/com.mojang")) {
                    currentMinecraftDataFolders.push("%appdata%/Minecraft Bedrock/Users/*/games/com.mojang");
                }
                if (!currentMinecraftDataFolders.includes("%appdata%/Minecraft Bedrock/games/com.mojang")) {
                    currentMinecraftDataFolders.push("%appdata%/Minecraft Bedrock/games/com.mojang");
                }
                if (currentMinecraftDataFolders.length !== originalLength) this.minecraftDataFolders = currentMinecraftDataFolders;
            }
            if (semver.satisfies(currentConfigVersion, "< 1.0.0-beta.18", { includePrerelease: true })) {
                const currentMinecraftDataFolders: string[] = this.minecraftDataFolders;
                const originalLength: number = currentMinecraftDataFolders.length;
                if (!currentMinecraftDataFolders.includes("Home/Library/Containers/com.mojang.minecraftpe/Data/Documents/games/com.mojang")) {
                    currentMinecraftDataFolders.push("Home/Library/Containers/com.mojang.minecraftpe/Data/Documents/games/com.mojang");
                }
                if (!currentMinecraftDataFolders.includes("Home/Library/Containers/com.mojang.minecraftpreview/Data/Documents/games/com.mojang")) {
                    currentMinecraftDataFolders.push("Home/Library/Containers/com.mojang.minecraftpreview/Data/Documents/games/com.mojang");
                }
                if (currentMinecraftDataFolders.length !== originalLength) this.minecraftDataFolders = currentMinecraftDataFolders;
            }
            if (semver.satisfies(currentConfigVersion, "< 1.0.0-beta.25", { includePrerelease: true })) {
                const currentExtraMinecraftDataFolders: string[] = this.extraMinecraftDataFolders;
                const originalLength: number = currentExtraMinecraftDataFolders.length;
                if (!currentExtraMinecraftDataFolders.includes("/Volumes/*/Users/*/AppData/Roaming/Minecraft Bedrock/Users/*/games/com.mojang")) {
                    currentExtraMinecraftDataFolders.push("/Volumes/*/Users/*/AppData/Roaming/Minecraft Bedrock/Users/*/games/com.mojang");
                }
                if (!currentExtraMinecraftDataFolders.includes("/Volumes/*/Users/*/AppData/Roaming/Minecraft Bedrock Preview/Users/*/games/com.mojang")) {
                    currentExtraMinecraftDataFolders.push("/Volumes/*/Users/*/AppData/Roaming/Minecraft Bedrock Preview/Users/*/games/com.mojang");
                }
                if (!currentExtraMinecraftDataFolders.includes("/Volumes/*/Users/*/AppData/Roaming/Minecraft Bedrock/games/com.mojang")) {
                    currentExtraMinecraftDataFolders.push("/Volumes/*/Users/*/AppData/Roaming/Minecraft Bedrock/games/com.mojang");
                }
                if (!currentExtraMinecraftDataFolders.includes("/Volumes/*/Users/*/AppData/Roaming/Minecraft Bedrock Preview/games/com.mojang")) {
                    currentExtraMinecraftDataFolders.push("/Volumes/*/Users/*/AppData/Roaming/Minecraft Bedrock Preview/games/com.mojang");
                }
                if (!currentExtraMinecraftDataFolders.includes("/Volumes/*/games/com.mojang")) {
                    currentExtraMinecraftDataFolders.push("/Volumes/*/games/com.mojang");
                }
                if (!currentExtraMinecraftDataFolders.includes("/Volumes/*/Documents/games/com.mojang")) {
                    currentExtraMinecraftDataFolders.push("/Volumes/*/Documents/games/com.mojang");
                }
                if (currentExtraMinecraftDataFolders.length !== originalLength) this.extraMinecraftDataFolders = currentExtraMinecraftDataFolders;
            }
            if (semver.satisfies(currentConfigVersion, "< 1.0.0-beta.26", { includePrerelease: true })) {
                const currentExtraMinecraftDataFolders: string[] = this.extraMinecraftDataFolders;
                const originalLength: number = currentExtraMinecraftDataFolders.length;
                for (const path of [
                    "/Volumes/*/Users/*/AppData/Local/Packages/Microsoft.MinecraftUWP_8wekyb3d8bbwe/LocalState/games/com.mojang",
                    "/Volumes/*/Users/*/AppData/Local/Packages/Microsoft.MinecraftWindowsBeta_8wekyb3d8bbwe/LocalState/games/com.mojang",
                    "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Local/Packages/Microsoft.MinecraftUWP_8wekyb3d8bbwe/LocalState/games/com.mojang",
                    "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Local/Packages/Microsoft.MinecraftWindowsBeta_8wekyb3d8bbwe/LocalState/games/com.mojang",
                    "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Roaming/Minecraft Bedrock/Users/*/games/com.mojang",
                    "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Roaming/Minecraft Bedrock Preview/Users/*/games/com.mojang",
                    "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Roaming/Minecraft Bedrock/games/com.mojang",
                    "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Roaming/Minecraft Bedrock Preview/games/com.mojang",
                    "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/games/com.mojang",
                    "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Documents/games/com.mojang",
                ]) {
                    if (!currentExtraMinecraftDataFolders.includes(path)) currentExtraMinecraftDataFolders.push(path);
                }
                if (currentExtraMinecraftDataFolders.length !== originalLength) this.extraMinecraftDataFolders = currentExtraMinecraftDataFolders;
            }
            if (semver.satisfies(currentConfigVersion, "< 1.0.0-beta.28", { includePrerelease: true })) {
                {
                    const currentMinecraftDataFolders: string[] = this.minecraftDataFolders;
                    const originalLength: number = currentMinecraftDataFolders.length;
                    for (const path of [
                        "%appdata%/levilauncher.exe/versions/*/Minecraft Bedrock/Users/*/games/com.mojang",
                        "%appdata%/levilauncher.exe/versions/*/Minecraft Bedrock Preview/Users/*/games/com.mojang",
                        "%appdata%/levilauncher.exe/versions/*/Minecraft Bedrock/games/com.mojang",
                        "%appdata%/levilauncher.exe/versions/*/Minecraft Bedrock Preview/games/com.mojang",
                    ]) {
                        if (!currentMinecraftDataFolders.includes(path)) currentMinecraftDataFolders.push(path);
                    }
                    if (currentMinecraftDataFolders.length !== originalLength) this.minecraftDataFolders = currentMinecraftDataFolders;
                }
                {
                    const currentExtraMinecraftDataFolders: string[] = this.extraMinecraftDataFolders;
                    const originalLength: number = currentExtraMinecraftDataFolders.length;
                    for (const path of [
                        "/Volumes/*/Users/*/AppData/Roaming/levilauncher.exe/versions/*/Minecraft Bedrock/Users/*/games/com.mojang",
                        "/Volumes/*/Users/*/AppData/Roaming/levilauncher.exe/versions/*/Minecraft Bedrock Preview/Users/*/games/com.mojang",
                        "/Volumes/*/Users/*/AppData/Roaming/levilauncher.exe/versions/*/Minecraft Bedrock/games/com.mojang",
                        "/Volumes/*/Users/*/AppData/Roaming/levilauncher.exe/versions/*/Minecraft Bedrock Preview/games/com.mojang",
                        "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Roaming/levilauncher.exe/versions/*/Minecraft Bedrock/Users/*/games/com.mojang",
                        "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Roaming/levilauncher.exe/versions/*/Minecraft Bedrock Preview/Users/*/games/com.mojang",
                        "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Roaming/levilauncher.exe/versions/*/Minecraft Bedrock/games/com.mojang",
                        "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Roaming/levilauncher.exe/versions/*/Minecraft Bedrock Preview/games/com.mojang",
                    ]) {
                        if (!currentExtraMinecraftDataFolders.includes(path)) currentExtraMinecraftDataFolders.push(path);
                    }
                    if (currentExtraMinecraftDataFolders.length !== originalLength) this.extraMinecraftDataFolders = currentExtraMinecraftDataFolders;
                }
            }
            if (semver.satisfies(currentConfigVersion, "< 1.0.0-beta.31", { includePrerelease: true })) {
                const currentMinecraftDataFolders: string[] = this.minecraftDataFolders;
                const originalLength: number = currentMinecraftDataFolders.length;
                for (const path of [
                    "%localappdata%/Packages/Microsoft.MinecraftEducationEdition_8wekyb3d8bbwe/LocalState/games/com.mojang",
                    "%localappdata%/Packages/Microsoft.MinecraftEducationPreview_8wekyb3d8bbwe/LocalState/games/com.mojang",
                ]) {
                    if (!currentMinecraftDataFolders.includes(path)) currentMinecraftDataFolders.push(path);
                }
                if (currentMinecraftDataFolders.length !== originalLength) this.minecraftDataFolders = currentMinecraftDataFolders;
            }
            if (semver.compareBuild(currentConfigVersion, "1.0.0-beta.35+BUILD.2") < 0) {
                {
                    const currentMinecraftDataFolders: string[] = this.minecraftDataFolders;
                    const originalLength: number = currentMinecraftDataFolders.length;
                    for (const path of [
                        "%appdata%/Minecraft Education Edition/Users/*/games/com.mojang",
                        "%appdata%/Minecraft Education Edition/games/com.mojang",
                        "Home/Library/Application Support/minecraftpe/games/com.mojang",
                    ]) {
                        if (!currentMinecraftDataFolders.includes(path)) currentMinecraftDataFolders.push(path);
                    }
                    if (currentMinecraftDataFolders.length !== originalLength) this.minecraftDataFolders = currentMinecraftDataFolders;
                }
                {
                    const currentExtraMinecraftDataFolders: string[] = this.extraMinecraftDataFolders;
                    const originalLength: number = currentExtraMinecraftDataFolders.length;
                    for (const path of [
                        "/Volumes/*/Users/*/AppData/Local/Packages/Microsoft.MinecraftEducationEdition_8wekyb3d8bbwe/LocalState/games/com.mojang",
                        "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Local/Packages/Microsoft.MinecraftEducationEdition_8wekyb3d8bbwe/LocalState/games/com.mojang",
                        "/Volumes/*/Users/*/AppData/Local/Packages/Microsoft.MinecraftEducationPreview_8wekyb3d8bbwe/LocalState/games/com.mojang",
                        "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Local/Packages/Microsoft.MinecraftEducationPreview_8wekyb3d8bbwe/LocalState/games/com.mojang",
                        "/Volumes/*/Users/*/AppData/Roaming/Minecraft Education Edition/Users/*/games/com.mojang",
                        "/Volumes/*/Users/*/AppData/Roaming/Minecraft Education Edition/games/com.mojang",
                        "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Roaming/Minecraft Education Edition/Users/*/games/com.mojang",
                        "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Roaming/Minecraft Education Edition/games/com.mojang",
                    ]) {
                        if (!currentExtraMinecraftDataFolders.includes(path)) currentExtraMinecraftDataFolders.push(path);
                    }
                    if (currentExtraMinecraftDataFolders.length !== originalLength) this.extraMinecraftDataFolders = currentExtraMinecraftDataFolders;
                }
            }
            if (semver.compareBuild(currentConfigVersion, "1.0.0-beta.35+BUILD.3") < 0) {
                {
                    const currentRandomTicksColumns = this.views.ticks.modeSettings.simple.sections.randomTicks.columns;
                    const originalLength: number = currentRandomTicksColumns.length;
                    for (const path of ["CurrentTick", "TickCount"] as const) {
                        if (!currentRandomTicksColumns.includes(path)) currentRandomTicksColumns.push(path);
                    }
                    if (currentRandomTicksColumns.length !== originalLength) {
                        this.views.ticks.modeSettings.simple.sections.randomTicks.columns = currentRandomTicksColumns;
                    }
                }
                {
                    const currentPendingTicksColumns = this.views.ticks.modeSettings.simple.sections.pendingTicks.columns;
                    const originalLength: number = currentPendingTicksColumns.length;
                    for (const path of ["CurrentTick", "TickCount"] as const) {
                        if (!currentPendingTicksColumns.includes(path)) currentPendingTicksColumns.push(path);
                    }
                    if (currentPendingTicksColumns.length !== originalLength) {
                        this.views.ticks.modeSettings.simple.sections.pendingTicks.columns = currentPendingTicksColumns;
                    }
                }
            }
            if (semver.compareBuild(currentConfigVersion, "1.0.0-beta.38+BUILD.2") < 0) {
                if (this.views.world.modeSettings["2D"].showGridDefault === true) {
                    this.views.world.modeSettings["2D"].showGridDefault = 8;
                }
            }
            if (semver.compareBuild(currentConfigVersion, "1.0.0-beta.38+BUILD.3") < 0) {
                {
                    const currentMinecraftDataFolders: string[] = this.minecraftDataFolders;
                    const originalLength: number = currentMinecraftDataFolders.length;
                    for (const path of ["%appdata%/MinecraftPE_Netease"]) {
                        if (!currentMinecraftDataFolders.includes(path)) currentMinecraftDataFolders.push(path);
                    }
                    if (currentMinecraftDataFolders.length !== originalLength) this.minecraftDataFolders = currentMinecraftDataFolders;
                }
                {
                    const currentExtraMinecraftDataFolders: string[] = this.extraMinecraftDataFolders;
                    const originalLength: number = currentExtraMinecraftDataFolders.length;
                    for (const path of [
                        "/Volumes/*/Users/*/AppData/Roaming/MinecraftPE_Netease",
                        "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Roaming/MinecraftPE_Netease",
                    ]) {
                        if (!currentExtraMinecraftDataFolders.includes(path)) currentExtraMinecraftDataFolders.push(path);
                    }
                    if (currentExtraMinecraftDataFolders.length !== originalLength) this.extraMinecraftDataFolders = currentExtraMinecraftDataFolders;
                }
            }
            if (semver.compareBuild(currentConfigVersion, "1.0.0-beta.38+BUILD.9") < 0) {
                const currentMapsSimpleModeColumns = this.views.maps.modeSettings.simple.columns;
                if (!currentMapsSimpleModeColumns.includes("Locked")) {
                    if (currentMapsSimpleModeColumns.includes("ID")) {
                        currentMapsSimpleModeColumns.splice(currentMapsSimpleModeColumns.indexOf("ID") + 1, 0, "Locked");
                    } else currentMapsSimpleModeColumns.push("Locked");
                    this.views.maps.modeSettings.simple.columns = currentMapsSimpleModeColumns;
                }
            }
            if (semver.compareBuild(currentConfigVersion, "1.0.0-beta.43+BUILD.3") < 0) {
                {
                    const currentMinecraftDataFolders: string[] = this.minecraftDataFolders;
                    const originalLength: number = currentMinecraftDataFolders.length;
                    for (const path of [
                        "%localappdata%/LeviLauncher/Instances/*/Minecraft Bedrock/Users/*/games/com.mojang",
                        "%localappdata%/LeviLauncher/Instances/*/Minecraft Bedrock Preview/Users/*/games/com.mojang",
                        "%localappdata%/LeviLauncher/Instances/*/Minecraft Bedrock/games/com.mojang",
                        "%localappdata%/LeviLauncher/Instances/*/Minecraft Bedrock Preview/games/com.mojang",
                        "Home/.local/share/bedrock-on-linux/compatdata/pfx/drive_c/users/steamuser/AppData/Roaming/Minecraft Bedrock/Users/*/games/com.mojang",
                        "Home/.local/share/bedrock-on-linux/compatdata/pfx/drive_c/users/steamuser/AppData/Roaming/Minecraft Bedrock/games/com.mojang",
                        "Home/.local/share/bedrock-on-linux/compatdata/pfx/drive_c/users/steamuser/AppData/Roaming/Minecraft Bedrock Preview/Users/*/games/com.mojang",
                        "Home/.local/share/bedrock-on-linux/compatdata/pfx/drive_c/users/steamuser/AppData/Roaming/Minecraft Bedrock Preview/games/com.mojang",
                    ]) {
                        if (!currentMinecraftDataFolders.includes(path)) currentMinecraftDataFolders.push(path);
                    }
                    if (currentMinecraftDataFolders.length !== originalLength) this.minecraftDataFolders = currentMinecraftDataFolders;
                }
                {
                    const currentExtraMinecraftDataFolders: string[] = this.extraMinecraftDataFolders;
                    const originalLength: number = currentExtraMinecraftDataFolders.length;
                    for (const path of [
                        "/Volumes/*/Users/*/AppData/Local/LeviLauncher/Instances/*/Minecraft Bedrock/Users/*/games/com.mojang",
                        "/Volumes/*/Users/*/AppData/Local/LeviLauncher/Instances/*/Minecraft Bedrock Preview/Users/*/games/com.mojang",
                        "/Volumes/*/Users/*/AppData/Local/LeviLauncher/Instances/*/Minecraft Bedrock/games/com.mojang",
                        "/Volumes/*/Users/*/AppData/Local/LeviLauncher/Instances/*/Minecraft Bedrock Preview/games/com.mojang",
                        "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Local/LeviLauncher/Instances/*/Minecraft Bedrock/Users/*/games/com.mojang",
                        "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Local/LeviLauncher/Instances/*/Minecraft Bedrock Preview/Users/*/games/com.mojang",
                        "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Local/LeviLauncher/Instances/*/Minecraft Bedrock/games/com.mojang",
                        "%APP_DATA_FOLDER_PATH%/mounted_volumes/*/Users/*/AppData/Local/LeviLauncher/Instances/*/Minecraft Bedrock Preview/games/com.mojang",
                    ]) {
                        if (!currentExtraMinecraftDataFolders.includes(path)) currentExtraMinecraftDataFolders.push(path);
                    }
                    if (currentExtraMinecraftDataFolders.length !== originalLength) this.extraMinecraftDataFolders = currentExtraMinecraftDataFolders;
                }
            }
            if (semver.compareBuild(currentConfigVersion, "1.0.0-beta.44+BUILD.2") < 0) {
                const currentMinecraftDataFolders: string[] = this.minecraftDataFolders;
                const originalLength: number = currentMinecraftDataFolders.length;
                for (const path of [
                    "Home/Library/Application Support/LeviLauncher/Runtimes/MetalSharp/prefix/drive_c/users/*/AppData/Roaming/Minecraft Bedrock/Users/*/games/com.mojang",
                    "Home/Library/Application Support/LeviLauncher/Runtimes/MetalSharp/prefix/drive_c/users/*/AppData/Roaming/Minecraft Bedrock/games/com.mojang",
                    "Home/Library/Application Support/LeviLauncher/Runtimes/MetalSharp/prefix/drive_c/users/*/AppData/Roaming/Minecraft Bedrock Preview/Users/*/games/com.mojang",
                    "Home/Library/Application Support/LeviLauncher/Runtimes/MetalSharp/prefix/drive_c/users/*/AppData/Roaming/Minecraft Bedrock Preview/games/com.mojang",
                    "Home/Library/Application Support/LeviLauncher/Instances/*/Minecraft Bedrock/Users/*/games/com.mojang",
                    "Home/Library/Application Support/LeviLauncher/Instances/*/Minecraft Bedrock/games/com.mojang",
                    "Home/Library/Application Support/LeviLauncher/Instances/*/Minecraft Bedrock Preview/Users/*/games/com.mojang",
                    "Home/Library/Application Support/LeviLauncher/Instances/*/Minecraft Bedrock Preview/games/com.mojang",
                ]) {
                    if (!currentMinecraftDataFolders.includes(path)) currentMinecraftDataFolders.push(path);
                }
                if (currentMinecraftDataFolders.length !== originalLength) this.minecraftDataFolders = currentMinecraftDataFolders;
            }
            // TODO: Uncomment this at add the correct version number when grouped search mode for the raw players tab mode is implemented.
            // if (semver.satisfies(currentConfigVersion, "< 1.0.0-beta.?", { includePrerelease: true })) {
            //     this.views.players.modeSettings.raw.searchMode = "grouped";
            // }
            if (semver.compareBuild(currentConfigVersion, VERSION_FULL) < 0) {
                this.version = VERSION_FULL;
            }
        }
        /**
         * Saves changes to the config file.
         *
         * @param data The data to save.
         */
        public saveChanges(data: ConfigJSON<true>): void {
            const existingData: ConfigJSON = this.getConfigData(true);
            function mergeConfigData<
                T extends Config | SubConfigValueTypes,
                Path extends PropertyPathsWithoutOuterContainingProperties<Config> | [] = [],
                EndPath extends Path[number] = Path[number],
            >(oldData: GetJSONTypeOfConfig<T>, newData: GetJSONTypeOfConfig<T, true>, path: Path = [] as unknown as Path): GetJSONTypeOfConfig<T> {
                const data = { ...oldData, ...newData };

                for (const [key, _value] of Object.entries(data) as [EndPath & keyof typeof data, any][]) {
                    // console.log(0, path, key, value, oldData, newData, data);
                    if (
                        key in (getPropertyAtPath(Config.defaults, path) ?? {}) &&
                        getPropertyAtPath(subConfigKeyStructure, [
                            ...path /* as Path */ /* TEMP: Remove the "as Path" comment once it is verified it isn't needed to stop TSC errors. */,
                            key,
                        ])
                    ) {
                        // console.log(0.1, path, key, value);
                        if (data[key] !== undefined && (typeof data[key] !== "object" || data[key] === null)) {
                            continue;
                        }
                        if (newData[key as keyof typeof newData] !== undefined) {
                            // console.log(1, path, key, data[key], data);
                            if (oldData[key as keyof typeof oldData] !== undefined) {
                                // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion -- TSC: TypeScript complains if the non-null assertion is not present.
                                data[key] = mergeConfigData(oldData[key as keyof typeof oldData]!, newData[key as keyof typeof newData]!, [
                                    ...path,
                                    key,
                                ] as any) as never;
                            } else {
                                data[key] = newData[key as keyof typeof newData] as never;
                            }
                            // console.log(2, path, key, data[key], data);
                            // return data[key];
                        } else if (key in data) {
                            // console.log(3, path, key, data[key], data);
                            // return data[key];
                        } else {
                            // console.log(4, path, key, data[key], data);
                            data[key] = (getPropertyAtPath(existingData, [...path, key]) ?? getPropertyAtPath(Config.defaults, [...path, key]) ?? {}) as never;
                            // console.log(5, path, key, data[key], data);
                            // return data[key];
                        }
                    }
                }
                return data;
            }
            const newData: ConfigJSON = mergeConfigData<Config, []>(existingData, data);
            this.#currentlyLoadedData = newData;
            if (!existsSync(APP_DATA_FOLDER_PATH)) {
                mkdirSync(APP_DATA_FOLDER_PATH, { recursive: true });
            }
            writeFileSync(path.join(APP_DATA_FOLDER_PATH, "./config.json"), JSONB.stringify(newData, null, 4), { encoding: "utf-8" });
            const emitConfigChange = (data: object, path: PropertyPathsWithoutOuterContainingProperties<Config> | [] = []): boolean => {
                let success: boolean = false;
                const dataAtCurrentPath = getPropertyAtPath(data, path);
                if (!dataAtCurrentPath) return false;
                for (const [key, value] of Object.entries(dataAtCurrentPath) as [string | number, any][]) {
                    const fullKey: ConfigEventMap["settingChanged"][0] = [...path, key].join(".") as ConfigEventMap["settingChanged"][0];
                    if (
                        [...path, key].reduce<unknown>(
                            (previousValue: unknown, currentValue: string | number): unknown =>
                                typeof previousValue === "object" && previousValue && currentValue in previousValue ?
                                    previousValue[currentValue as never]
                                :   undefined,
                            subConfigKeyStructure
                        )
                    ) {
                        if (emitConfigChange(data, [...path, key] as never)) {
                            success = true;
                            continue;
                        }
                    }
                    if (getPropertyAtPath(Config.defaults, path as any)) {
                        success = true;
                        this.emit(`settingChanged:${fullKey}`, value as never);
                        // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion -- TSC
                        this.emit("settingChanged", fullKey as never, value as never);
                    }
                }
                return success;
            };
            emitConfigChange(data);
            this.emit("configUpdated", newData);
        }
        /**
         * Gets the config data.
         *
         * @param forceReloadIfUndefined Whether to force a reload if the data is undefined. Defaults to `false`.
         * @returns The config data.
         */
        public getConfigData(forceReloadIfUndefined: boolean = false): ConfigJSON {
            /* 
            if (!disableConfigUpdate && Date.now() - this.#lastDataLoadTime > 1000) {
                this.#currentlyLoadedData = this.readConfigFile() ?? this.#currentlyLoadedData;
                this.#lastDataLoadTime = Date.now();
            } */
            return this.#currentlyLoadedData ?? (forceReloadIfUndefined ? this.readConfigFile() : undefined);
        }
        /**
         * Reads the config file.
         *
         * @returns The data from the config file.
         */
        public readConfigFile(): ConfigJSON {
            if (!existsSync(path.join(APP_DATA_FOLDER_PATH, "./config.json"))) {
                mkdirSync(APP_DATA_FOLDER_PATH, { recursive: true });
                writeFileSync(path.join(APP_DATA_FOLDER_PATH, "./config.json"), JSONB.stringify(Config.defaults, null, 4), { encoding: "utf-8" });
            }
            return { ...Config.defaults, ...JSONB.parse(readFileSync(path.join(APP_DATA_FOLDER_PATH, "./config.json"), { encoding: "utf-8" })) } as ConfigJSON;
        }
        /**
         * The newest version of the app that this config was used for.
         *
         * @default "0.0.0"
         */
        public get version(): string {
            return this.getConfigData().version ?? "0.0.0";
        }
        public set version(value: string | undefined) {
            this.saveChanges({ version: value ?? Config.defaults.version });
        }
        /**
         * The Minecraft data folders, should be globs.
         *
         * These are folders that will directly contain a `minecraftWorlds` or `worlds` folder containing all your Minecraft world folders.
         *
         * These are shown on the start screen.
         *
         * @default
         * ```typescript
         * [
         *     // ======== UWP (Windows) ========
         *     // Minecraft for Windows
         *     "%localappdata%/Packages/Microsoft.MinecraftUWP_8wekyb3d8bbwe/LocalState/games/com.mojang",
         *     // Minecraft Preview
         *     "%localappdata%/Packages/Microsoft.MinecraftWindowsBeta_8wekyb3d8bbwe/LocalState/games/com.mojang",
         *     // Minecraft Education
         *     "%localappdata%/Packages/Microsoft.MinecraftEducationEdition_8wekyb3d8bbwe/LocalState/games/com.mojang",
         *     // Minecraft Education Preview
         *     "%localappdata%/Packages/Microsoft.MinecraftEducationPreview_8wekyb3d8bbwe/LocalState/games/com.mojang",
         *
         *     // ======== GDK (Windows) ========
         *     // Minecraft for Windows
         *     "%appdata%/Minecraft Bedrock/Users/*\/games/com.mojang",
         *     "%appdata%/Minecraft Bedrock/games/com.mojang",
         *     // Minecraft Preview
         *     "%appdata%/Minecraft Bedrock Preview/Users/*\/games/com.mojang",
         *     "%appdata%/Minecraft Bedrock Preview/games/com.mojang",
         *     // Minecraft Education
         *     "%appdata%/Minecraft Education Edition/Users/*\/games/com.mojang",
         *     "%appdata%/Minecraft Education Edition/games/com.mojang",
         *     // There is no GDK version of Minecraft Education Preview yet.
         *
         *     // ======== Other (Windows) ========
         *     // Minecraft China
         *     "%appdata%/MinecraftPE_Netease",
         *
         *     // ======== Other Platforms ========
         *     // Minecraft Education and Minecraft Education Beta (macOS)
         *     "Home/Library/Application Support/minecraftpe/games/com.mojang",
         *
         *     // ======== Custom Launchers ========
         *     // MCPELauncher (Linux/macOS)
         *     "Home/.var/app/io.mrarm.mcpelauncher/data/mcpelauncher/games/com.mojang",
         *     "Home/.local/share/mcpelauncher/games/com.mojang",
         *     "Home/Library/Application Support/mcpelauncher/games/com.mojang",
         *     // LeviLauncher (Windows)
         *     "%appdata%/levilauncher.exe/versions/*\/Minecraft Bedrock/Users/*\/games/com.mojang",
         *     "%appdata%/levilauncher.exe/versions/*\/Minecraft Bedrock Preview/Users/*\/games/com.mojang",
         *     "%appdata%/levilauncher.exe/versions/*\/Minecraft Bedrock/games/com.mojang",
         *     "%appdata%/levilauncher.exe/versions/*\/Minecraft Bedrock Preview/games/com.mojang",
         *     // PlayCover (macOS)
         *     "Home/Library/Containers/com.mojang.minecraftpe/Data/Documents/games/com.mojang",
         *     "Home/Library/Containers/com.mojang.minecraftpreview/Data/Documents/games/com.mojang",
         * ]
         * ```
         */
        public get minecraftDataFolders(): string[] {
            return this.getConfigData().minecraftDataFolders ?? Config.defaults.minecraftDataFolders;
        }
        public set minecraftDataFolders(value: string[] | undefined) {
            this.saveChanges({ minecraftDataFolders: value ?? Config.defaults.minecraftDataFolders });
        }
        /**
         * The isolated Minecraft worlds folders, should be globs.
         *
         * These are folders that directly contain all your Minecraft world folders. The app will not be able to access development resource or behavior packs that worlds in these folders are using, only resource and behavior packs that are stored in the worlds files.
         *
         * These are shown on the start screen.
         *
         * @default
         * ```typescript
         * []
         * ```
         */
        public get isolatedMinecraftWorldsFolders(): string[] {
            return this.getConfigData().isolatedMinecraftWorldsFolders ?? Config.defaults.isolatedMinecraftWorldsFolders;
        }
        public set isolatedMinecraftWorldsFolders(value: string[] | undefined) {
            this.saveChanges({ isolatedMinecraftWorldsFolders: value ?? Config.defaults.isolatedMinecraftWorldsFolders });
        }
        /**
         * The extra Minecraft data folders, should be globs.
         *
         * These are folders that will directly contain a `minecraftWorlds` or `worlds` folder containing all your Minecraft world folders.
         *
         * These are not shown on the start screen unless you click show more
         *
         * @default
         * ```typescript
         * [
         *     // ======== Custom Launchers ========
         *     // Bedrock Launcher (UWP) (Windows)
         *     "%appdata%/.minecraft_bedrock/installations/*\/packageData",
         *     "%appdata%/.minecraft_bedrock/installations/*\/*\/packageData",
         *
         *     // ================ Mounted Volumes ================
         *
         *     // ======== UWP (Windows Volumes) ========
         *     // Minecraft for Windows
         *     "/Volumes/*\/Users/*\/AppData/Local/Packages/Microsoft.MinecraftUWP_8wekyb3d8bbwe/LocalState/games/com.mojang",
         *     "%APP_DATA_FOLDER_PATH%/mounted_volumes/*\/Users/*\/AppData/Local/Packages/Microsoft.MinecraftUWP_8wekyb3d8bbwe/LocalState/games/com.mojang",
         *     // Minecraft Preview
         *     "/Volumes/*\/Users/*\/AppData/Local/Packages/Microsoft.MinecraftWindowsBeta_8wekyb3d8bbwe/LocalState/games/com.mojang",
         *     "%APP_DATA_FOLDER_PATH%/mounted_volumes/*\/Users/*\/AppData/Local/Packages/Microsoft.MinecraftWindowsBeta_8wekyb3d8bbwe/LocalState/games/com.mojang",
         *     // Minecraft Education
         *     "/Volumes/*\/Users/*\/AppData/Local/Packages/Microsoft.MinecraftEducationEdition_8wekyb3d8bbwe/LocalState/games/com.mojang",
         *     "%APP_DATA_FOLDER_PATH%/mounted_volumes/*\/Users/*\/AppData/Local/Packages/Microsoft.MinecraftEducationEdition_8wekyb3d8bbwe/LocalState/games/com.mojang",
         *     // Minecraft Education Preview
         *     "/Volumes/*\/Users/*\/AppData/Local/Packages/Microsoft.MinecraftEducationPreview_8wekyb3d8bbwe/LocalState/games/com.mojang",
         *     "%APP_DATA_FOLDER_PATH%/mounted_volumes/*\/Users/*\/AppData/Local/Packages/Microsoft.MinecraftEducationPreview_8wekyb3d8bbwe/LocalState/games/com.mojang",
         *
         *     // ======== GDK (Windows) ========
         *     // Minecraft for Windows
         *     "/Volumes/*\/Users/*\/AppData/Roaming/Minecraft Bedrock/Users/*\/games/com.mojang",
         *     "/Volumes/*\/Users/*\/AppData/Roaming/Minecraft Bedrock/games/com.mojang",
         *     "%APP_DATA_FOLDER_PATH%/mounted_volumes/*\/Users/*\/AppData/Roaming/Minecraft Bedrock/Users/*\/games/com.mojang",
         *     "%APP_DATA_FOLDER_PATH%/mounted_volumes/*\/Users/*\/AppData/Roaming/Minecraft Bedrock/games/com.mojang",
         *     // Minecraft Preview
         *     "/Volumes/*\/Users/*\/AppData/Roaming/Minecraft Bedrock Preview/Users/*\/games/com.mojang",
         *     "/Volumes/*\/Users/*\/AppData/Roaming/Minecraft Bedrock Preview/games/com.mojang",
         *     "%APP_DATA_FOLDER_PATH%/mounted_volumes/*\/Users/*\/AppData/Roaming/Minecraft Bedrock Preview/Users/*\/games/com.mojang",
         *     "%APP_DATA_FOLDER_PATH%/mounted_volumes/*\/Users/*\/AppData/Roaming/Minecraft Bedrock Preview/games/com.mojang",
         *     // Minecraft Education
         *     "/Volumes/*\/Users/*\/AppData/Roaming/Minecraft Education Edition/Users/*\/games/com.mojang",
         *     "/Volumes/*\/Users/*\/AppData/Roaming/Minecraft Education Edition/games/com.mojang",
         *     "%APP_DATA_FOLDER_PATH%/mounted_volumes/*\/Users/*\/AppData/Roaming/Minecraft Education Edition/Users/*\/games/com.mojang",
         *     "%APP_DATA_FOLDER_PATH%/mounted_volumes/*\/Users/*\/AppData/Roaming/Minecraft Education Edition/games/com.mojang",
         *     // There is no GDK version of Minecraft Education Preview yet.
         *
         *     // ======== Other (Windows) ========
         *     // Minecraft China
         *     "/Volumes/*\/Users/*\/AppData/Roaming/MinecraftPE_Netease",
         *     "%APP_DATA_FOLDER_PATH%/mounted_volumes/*\/Users/*\/AppData/Roaming/MinecraftPE_Netease",
         *
         *     // ======== Other Platforms ========
         *     // All Minecraft Editions (iOS (mounted))
         *     "/Volumes/*\/games/com.mojang",
         *     "/Volumes/*\/Documents/games/com.mojang",
         *     "%APP_DATA_FOLDER_PATH%/mounted_volumes/*\/games/com.mojang",
         *     "%APP_DATA_FOLDER_PATH%/mounted_volumes/*\/Documents/games/com.mojang",
         *
         *     // ======== Custom Launchers ========
         *     // LeviLauncher (Windows)
         *     "/Volumes/*\/Users/*\/AppData/Roaming/levilauncher.exe/versions/*\/Minecraft Bedrock/Users/*\/games/com.mojang",
         *     "/Volumes/*\/Users/*\/AppData/Roaming/levilauncher.exe/versions/*\/Minecraft Bedrock Preview/Users/*\/games/com.mojang",
         *     "/Volumes/*\/Users/*\/AppData/Roaming/levilauncher.exe/versions/*\/Minecraft Bedrock/games/com.mojang",
         *     "/Volumes/*\/Users/*\/AppData/Roaming/levilauncher.exe/versions/*\/Minecraft Bedrock Preview/games/com.mojang",
         *     "%APP_DATA_FOLDER_PATH%/mounted_volumes/*\/Users/*\/AppData/Roaming/levilauncher.exe/versions/*\/Minecraft Bedrock/Users/*\/games/com.mojang",
         *     "%APP_DATA_FOLDER_PATH%/mounted_volumes/*\/Users/*\/AppData/Roaming/levilauncher.exe/versions/*\/Minecraft Bedrock Preview/Users/*\/games/com.mojang",
         *     "%APP_DATA_FOLDER_PATH%/mounted_volumes/*\/Users/*\/AppData/Roaming/levilauncher.exe/versions/*\/Minecraft Bedrock/games/com.mojang",
         *     "%APP_DATA_FOLDER_PATH%/mounted_volumes/*\/Users/*\/AppData/Roaming/levilauncher.exe/versions/*\/Minecraft Bedrock Preview/games/com.mojang",
         * ]
         * ```
         */
        public get extraMinecraftDataFolders(): string[] {
            return this.getConfigData().extraMinecraftDataFolders ?? Config.defaults.extraMinecraftDataFolders;
        }
        public set extraMinecraftDataFolders(value: string[] | undefined) {
            this.saveChanges({ extraMinecraftDataFolders: value ?? Config.defaults.extraMinecraftDataFolders });
        }
        /**
         * The extra isolated Minecraft worlds folders, should be globs.
         *
         * These are folders that directly contain all your Minecraft world folders. The app will not be able to access development resource or behavior packs that worlds in these folders are using, only resource and behavior packs that are stored in the worlds files.
         *
         * These are not shown on the start screen unless you click show more
         *
         * @default
         * ```typescript
         * []
         * ```
         */
        public get extraIsolatedMinecraftWorldsFolders(): string[] {
            return this.getConfigData().extraIsolatedMinecraftWorldsFolders ?? Config.defaults.extraIsolatedMinecraftWorldsFolders;
        }
        public set extraIsolatedMinecraftWorldsFolders(value: string[] | undefined) {
            this.saveChanges({ extraIsolatedMinecraftWorldsFolders: value ?? Config.defaults.extraIsolatedMinecraftWorldsFolders });
        }
        /**
         * Finds all matching Minecraft data folder search locations.
         *
         * This replaces special codes with their corresponding environment variable values.
         *
         * @returns The parsed Minecraft data folder search locations.
         */
        public async getParsedMinecraftDataFolders(): Promise<string[]> {
            return (
                await Promise.all(
                    this.minecraftDataFolders.map(
                        async (location: string): Promise<string[]> =>
                            await glob(
                                location
                                    .replaceAll(/%appdata%/gi, process.env.APPDATA!)
                                    .replace(/^Home(?=\/)/, process.env.HOME!)
                                    .replaceAll(/%userprofile%/gi, process.env.USERPROFILE!)
                                    .replaceAll(/%programdata%/gi, process.env.ProgramData!)
                                    .replaceAll(/%programfiles%/gi, process.env.ProgramFiles!)
                                    .replaceAll(/%localappdata%/gi, process.env.LOCALAPPDATA!)
                                    .replaceAll(/%temp%/gi, process.env.TEMP!)
                                    .replaceAll(/%tmp%/gi, process.env.TMP!)
                                    .replaceAll(/%tmpdir%/gi, process.env.TMPDIR!)
                                    .replaceAll(/%public%/gi, process.env.PUBLIC!)
                                    .replaceAll(/%Home%/gi, process.env.HOME!)
                                    .replaceAll(/%APP_DATA_FOLDER_PATH%/gi, APP_DATA_FOLDER_PATH)
                                    .split("\\")
                                    .join("/")
                                    .replace(/(?<!\/)$/, "/"),
                                {
                                    absolute: true,
                                    realpath: true,
                                }
                            )
                    )
                )
            ).flat();
        }
        /**
         * Finds all matching isolated Minecraft worlds folder search locations.
         *
         * This replaces special codes with their corresponding environment variable values.
         *
         * @returns The parsed isolated Minecraft worlds folder search locations.
         */
        public async getParsedIsolatedMinecraftWorldsFolders(): Promise<string[]> {
            return (
                await Promise.all(
                    this.isolatedMinecraftWorldsFolders.map(
                        async (location: string): Promise<string[]> =>
                            await glob(
                                location
                                    .replaceAll(/%appdata%/gi, process.env.APPDATA!)
                                    .replace(/^Home(?=\/)/, process.env.HOME!)
                                    .replaceAll(/%userprofile%/gi, process.env.USERPROFILE!)
                                    .replaceAll(/%programdata%/gi, process.env.ProgramData!)
                                    .replaceAll(/%programfiles%/gi, process.env.ProgramFiles!)
                                    .replaceAll(/%localappdata%/gi, process.env.LOCALAPPDATA!)
                                    .replaceAll(/%temp%/gi, process.env.TEMP!)
                                    .replaceAll(/%tmp%/gi, process.env.TMP!)
                                    .replaceAll(/%tmpdir%/gi, process.env.TMPDIR!)
                                    .replaceAll(/%public%/gi, process.env.PUBLIC!)
                                    .replaceAll(/%Home%/gi, process.env.HOME!)
                                    .replaceAll(/%APP_DATA_FOLDER_PATH%/gi, APP_DATA_FOLDER_PATH)
                                    .split("\\")
                                    .join("/")
                                    .replace(/(?<!\/)$/, "/"),
                                {
                                    absolute: true,
                                    realpath: true,
                                }
                            )
                    )
                )
            ).flat();
        }
        /**
         * Finds all matching extra Minecraft data folder search locations.
         *
         * This replaces special codes with their corresponding environment variable values.
         *
         * @returns The parsed extra Minecraft data folder search locations.
         */
        public async getParsedExtraMinecraftDataFolders(): Promise<string[]> {
            return (
                await Promise.all(
                    this.extraMinecraftDataFolders.map(
                        async (location: string): Promise<string[]> =>
                            await glob(
                                location
                                    .replaceAll(/%appdata%/gi, process.env.APPDATA!)
                                    .replace(/^Home(?=\/)/, process.env.HOME!)
                                    .replaceAll(/%userprofile%/gi, process.env.USERPROFILE!)
                                    .replaceAll(/%programdata%/gi, process.env.ProgramData!)
                                    .replaceAll(/%programfiles%/gi, process.env.ProgramFiles!)
                                    .replaceAll(/%localappdata%/gi, process.env.LOCALAPPDATA!)
                                    .replaceAll(/%temp%/gi, process.env.TEMP!)
                                    .replaceAll(/%tmp%/gi, process.env.TMP!)
                                    .replaceAll(/%tmpdir%/gi, process.env.TMPDIR!)
                                    .replaceAll(/%public%/gi, process.env.PUBLIC!)
                                    .replaceAll(/%Home%/gi, process.env.HOME!)
                                    .replaceAll(/%APP_DATA_FOLDER_PATH%/gi, APP_DATA_FOLDER_PATH)
                                    .split("\\")
                                    .join("/")
                                    .replace(/(?<!\/)$/, "/"),
                                {
                                    absolute: true,
                                }
                            )
                    )
                )
            ).flat();
        }
        /**
         * Finds all matching extra isolated Minecraft worlds folder search locations.
         *
         * This replaces special codes with their corresponding environment variable values.
         *
         * @returns The parsed extra isolated Minecraft worlds folder search locations.
         */
        public async getParsedExtraIsolatedMinecraftWorldsFolders(): Promise<string[]> {
            return (
                await Promise.all(
                    this.extraIsolatedMinecraftWorldsFolders.map(
                        async (location: string): Promise<string[]> =>
                            await glob(
                                location
                                    .replaceAll(/%appdata%/gi, process.env.APPDATA!)
                                    .replace(/^Home(?=\/)/, process.env.HOME!)
                                    .replaceAll(/%userprofile%/gi, process.env.USERPROFILE!)
                                    .replaceAll(/%programdata%/gi, process.env.ProgramData!)
                                    .replaceAll(/%programfiles%/gi, process.env.ProgramFiles!)
                                    .replaceAll(/%localappdata%/gi, process.env.LOCALAPPDATA!)
                                    .replaceAll(/%temp%/gi, process.env.TEMP!)
                                    .replaceAll(/%tmp%/gi, process.env.TMP!)
                                    .replaceAll(/%tmpdir%/gi, process.env.TMPDIR!)
                                    .replaceAll(/%public%/gi, process.env.PUBLIC!)
                                    .replaceAll(/%Home%/gi, process.env.HOME!)
                                    .replaceAll(/%APP_DATA_FOLDER_PATH%/gi, APP_DATA_FOLDER_PATH)
                                    .split("\\")
                                    .join("/")
                                    .replace(/(?<!\/)$/, "/"),
                                {
                                    absolute: true,
                                    realpath: true,
                                }
                            )
                    )
                )
            ).flat();
        }
        /**
         * The list of integrations that should be automatically applied without prompting.
         *
         * @default
         * ```typescript
         * []
         * ```
         */
        public get enabledAutoApplyIntegrations(): ConfigConstants.AutoApplySupportedIntegrationId[] {
            return this.getConfigData().enabledAutoApplyIntegrations ?? Config.defaults.enabledAutoApplyIntegrations;
        }
        public set enabledAutoApplyIntegrations(value: ConfigConstants.AutoApplySupportedIntegrationId[] | undefined) {
            this.saveChanges({ enabledAutoApplyIntegrations: value ?? Config.defaults.enabledAutoApplyIntegrations });
        }
        /**
         * The list of integrations that should not be automatically applied or prompted for.
         *
         * @default
         * ```typescript
         * []
         * ```
         */
        public get disabledAutoApplyIntegrations(): ConfigConstants.AutoApplySupportedIntegrationId[] {
            return this.getConfigData().enabledAutoApplyIntegrations ?? Config.defaults.enabledAutoApplyIntegrations;
        }
        public set disabledAutoApplyIntegrations(value: ConfigConstants.AutoApplySupportedIntegrationId[] | undefined) {
            this.saveChanges({ enabledAutoApplyIntegrations: value ?? Config.defaults.enabledAutoApplyIntegrations });
        }
        /**
         * The list of integrations that should be completely hidden from the integrations sidebar tab.
         *
         * @todo
         *
         * @default
         * ```typescript
         * []
         * ```
         */
        public get hiddenIntegrations(): ConfigConstants.IntegrationId[] {
            return this.getConfigData().hiddenIntegrations ?? Config.defaults.hiddenIntegrations;
        }
        public set hiddenIntegrations(value: ConfigConstants.IntegrationId[] | undefined) {
            this.saveChanges({ hiddenIntegrations: value ?? Config.defaults.hiddenIntegrations });
        }
        /**
         * The list of dialogs that have been shown.
         *
         * @default
         * ```typescript
         * []
         * ```
         */
        public get shownDialogs(): LooseAutocomplete<ConfigConstants.DialogId>[] {
            return this.getConfigData().shownDialogs ?? Config.defaults.shownDialogs;
        }
        public set shownDialogs(value: LooseAutocomplete<ConfigConstants.DialogId>[] | undefined) {
            this.saveChanges({ shownDialogs: value ?? Config.defaults.shownDialogs });
        }
        /**
         * The GUI scale of the app.
         *
         * This is added to {@link baseGUIScale} to get the actual GUI scale.
         *
         * @deprecated
         *
         * @default 0
         *
         * @example -1
         */
        public get GUIScale(): number {
            return this.getConfigData().GUIScale ?? Config.defaults.GUIScale;
        }
        /** @deprecated */
        public set GUIScale(value: number | undefined) {
            this.saveChanges({ GUIScale: value ?? Config.defaults.GUIScale });
        }
        /**
         * The GUI scale override of the app.
         *
         * If this is not `null`, this will override the value of {@link actualGUIScale}.
         *
         * @deprecated
         *
         * @default null
         *
         * @example 3
         */
        public get GUIScaleOverride(): number | null {
            return this.getConfigData().GUIScaleOverride ?? Config.defaults.GUIScaleOverride;
        }
        /** @deprecated */
        public set GUIScaleOverride(value: number | null | undefined) {
            this.saveChanges({ GUIScaleOverride: value ?? Config.defaults.GUIScaleOverride });
        }
        /**
         * The base GUI scale of the app.
         *
         * It is calculated using this expression:
         * ```typescript
         * Math.max(1, Math.min(Math.floor(innerWidth / 320), Math.floor(innerHeight / 240)))
         * ```
         *
         * @readonly
         *
         * @deprecated
         */
        public get baseGUIScale(): number {
            return Math.max(1, Math.min(Math.floor((innerWidth - 280) / 320), Math.floor(innerHeight / 240)));
        }
        /**
         * The calculated GUI scale of the app.
         *
         * This is the sum of {@link baseGUIScale} and {@link GUIScale}.
         *
         * Note: {@link GUIScale} will be clamped to be between `-Math.max(baseGUIScale - 3, 0)` and `0`.
         *
         * @readonly
         *
         * @deprecated
         */
        public get calculatedGUIScale(): number {
            const baseGUIScale: number = this.baseGUIScale;
            return Math.max(baseGUIScale + Math.max(this.GUIScale, -Math.max(baseGUIScale - 3, 0)), 1);
        }
        /**
         * The actual GUI scale of the app.
         *
         * If {@link GUIScaleOverride} is not `null`, this will be the value of {@link GUIScaleOverride}.
         *
         * Otherwise, this is the sum of {@link baseGUIScale} and {@link GUIScaleOverride}.
         *
         * @readonly
         *
         * @deprecated
         */
        public get actualGUIScale(): number {
            return this.GUIScaleOverride ?? this.calculatedGUIScale;
        }
        /**
         * Whether to attempt to keep the current config when updating the version.
         */
        public get attemptToKeepCurrentConfigWhenUpdatingVersion(): boolean {
            return this.getConfigData().attemptToKeepCurrentConfigWhenUpdatingVersion ?? Config.defaults.attemptToKeepCurrentConfigWhenUpdatingVersion;
        }
        public set attemptToKeepCurrentConfigWhenUpdatingVersion(value: boolean | undefined) {
            this.saveChanges({ attemptToKeepCurrentConfigWhenUpdatingVersion: value ?? Config.defaults.attemptToKeepCurrentConfigWhenUpdatingVersion });
        }
        public get theme(): "auto" | "dark" | "light" | "blue" {
            return this.getConfigData().theme ?? Config.defaults.theme;
        }
        public set theme(value: "auto" | "dark" | "light" | "blue" | undefined) {
            this.saveChanges({ theme: value ?? Config.defaults.theme });
        }
        public get actualTheme(): "dark" | "light" | "blue" {
            return (
                this.theme === "auto" ?
                    nativeTheme.shouldUseDarkColors ?
                        "dark"
                    :   "light"
                :   this.theme
            );
        }
        public get debugHUD(): (typeof ConfigConstants.debugOverlayModeList)[number] {
            return this.getConfigData().debugHUD ?? Config.defaults.debugHUD;
        }
        public set debugHUD(value: (typeof ConfigConstants.debugOverlayModeList)[number] | undefined) {
            this.saveChanges({ debugHUD: value ?? Config.defaults.debugHUD });
        }
        public get debugHUDDropShadow(): boolean {
            return this.getConfigData().debugHUDDropShadow ?? Config.defaults.debugHUDDropShadow;
        }
        public set debugHUDDropShadow(value: boolean | undefined) {
            this.saveChanges({ debugHUDDropShadow: value ?? Config.defaults.debugHUDDropShadow });
        }
        /**
         * Whether to quit the application when all windows are closed.
         *
         * @platform darwin
         *
         * @default false
         */
        public get quitOnCloseAllWindows(): boolean {
            return this.getConfigData().quitOnCloseAllWindows ?? Config.defaults.quitOnCloseAllWindows;
        }
        public set quitOnCloseAllWindows(value: boolean | undefined) {
            this.saveChanges({ quitOnCloseAllWindows: value ?? Config.defaults.quitOnCloseAllWindows });
        }
        /**
         * The file size units to use.
         *
         * - "binary": Use binary units (KiB, MiB, GiB, etc.).
         * - "metric": Use metric units (kB, MB, GB, etc.).
         *
         * @default "binary"
         */
        public get fileSizeUnits(): "binary" | "metric" {
            return this.getConfigData().fileSizeUnits ?? Config.defaults.fileSizeUnits;
        }
        public set fileSizeUnits(value: "binary" | "metric" | undefined) {
            this.saveChanges({
                fileSizeUnits: value ?? Config.defaults.fileSizeUnits,
            });
        }
        /**
         * Whether or not to show the world sizes on the world selector list on the main menu.
         *
         * This may slow down the loading of the world selector list and increase disk usage while it is loading.
         *
         * @default false
         */
        // IDEA: Add a way to enable this only for regular world folder locations, and not for the extra ones.
        public get showWorldSizesOnWorldList(): boolean {
            return this.getConfigData().showWorldSizesOnWorldList ?? Config.defaults.showWorldSizesOnWorldList;
        }
        public set showWorldSizesOnWorldList(value: boolean | undefined) {
            this.saveChanges({ showWorldSizesOnWorldList: value ?? Config.defaults.showWorldSizesOnWorldList });
        }
        /**
         * Whether or not to show the `level.dat` `StorageVersion` of worlds on the world selector list on the main menu.
         *
         * @default false
         */
        public get showWorldStorageVersionsOnWorldList(): boolean {
            return this.getConfigData().showWorldStorageVersionsOnWorldList ?? Config.defaults.showWorldStorageVersionsOnWorldList;
        }
        public set showWorldStorageVersionsOnWorldList(value: boolean | undefined) {
            this.saveChanges({ showWorldStorageVersionsOnWorldList: value ?? Config.defaults.showWorldStorageVersionsOnWorldList });
        }
        /**
         * Whether to use async mode in entry views.
         *
         * Async mode loads NBT data for entries only when the page containing them is selected or when searching through them.
         *
         * It loads data as needed and unloads it after, this makes the initial view load faster and dramatically reduces memory usage,
         * but makes it slightly slower to switch between pages, and makes searching through entries a lot slower.
         *
         * - `"auto"`: Automatically determine whether async mode should be used based on the number of entries in the view and the total number of LevelDB keys in the world.
         * - `true`: Use async mode in entry views.
         * - `false`: Don't use async mode in entry views.
         *
         * @default "auto"
         */
        public get useAsyncModeInEntryViews(): "auto" | boolean {
            return this.getConfigData().useAsyncModeInEntryViews ?? Config.defaults.useAsyncModeInEntryViews;
        }
        public set useAsyncModeInEntryViews(value: "auto" | boolean | undefined) {
            this.saveChanges({ useAsyncModeInEntryViews: value ?? Config.defaults.useAsyncModeInEntryViews });
        }
        /**
         * When {@link useAsyncModeInEntryViews} is `"auto"`, this is the number of entries in the view before async mode is used.
         *
         * @default 2500
         */
        public get asyncModeEntryThreshold(): number {
            return this.getConfigData().asyncModeEntryThreshold ?? Config.defaults.asyncModeEntryThreshold;
        }
        public set asyncModeEntryThreshold(value: number | undefined) {
            this.saveChanges({ asyncModeEntryThreshold: value ?? Config.defaults.asyncModeEntryThreshold });
        }
        /**
         * When {@link useAsyncModeInEntryViews} is `"auto"`, this is the total number of LevelDB keys in the world before async mode is used.
         *
         * @default 5000000
         */
        public get asyncModeTotalKeyCountThreshold(): number {
            return this.getConfigData().asyncModeTotalKeyCountThreshold ?? Config.defaults.asyncModeTotalKeyCountThreshold;
        }
        public set asyncModeTotalKeyCountThreshold(value: number | undefined) {
            this.saveChanges({ asyncModeTotalKeyCountThreshold: value ?? Config.defaults.asyncModeTotalKeyCountThreshold });
        }
        /**
         * The number of Digest LevelDB keys in the world that will disable looking up the dimension of entities in the Entities left sidebar tab.
         *
         * @default 100000
         */
        public get noLookupEntityDimensionDigestKeyThreshold(): number {
            return this.getConfigData().noLookupEntityDimensionDigestKeyThreshold ?? Config.defaults.noLookupEntityDimensionDigestKeyThreshold;
        }
        public set noLookupEntityDimensionDigestKeyThreshold(value: number | undefined) {
            this.saveChanges({ noLookupEntityDimensionDigestKeyThreshold: value ?? Config.defaults.noLookupEntityDimensionDigestKeyThreshold });
        }
        /**
         * What to do when an out-of-bounds value is entered in the Node editor.
         *
         * - `"discard_bits_auto"`: Discards higher bits, if the value is negative it will discard bits as if it was a signed integer, if it is positive it will discard bits as if it was an unsigned integer. If the value is not an integer, it will clamp the value instead. ex. for a byte, -129 would become 127 and 384 would become 128.
         * - `"discard_bits_signed"`: Discards higher bits, will discard bits as if it was a signed integer. If the value is not an integer, it will clamp the value instead. ex. for a byte, -129 would become 127 and 384 would become -128.
         * - `"clamp"`: Clamp the value to the closest bound. ex. for a byte, -129 would become -128 and 384 would become 255.
         * - `"error"`: Treats it like an error and does not allow the input, like how it responds to entering NaN into a byte's value.
         * - `"ignore_with_warn"`: Ignores the issue and lets you enter the value anyways, but flashes the text box yellow and (in the future) shows a warning message.
         * - `"ignore"`: Ignores the issue and lets you enter the value anyways.
         *
         * @default "clamp"
         */
        // TEMP: When the warning messages in the Node editor are implemented, remove the "(in the future)" text above.
        public get nodeEditorValueOutOfBoundsAction(): ConfigConstants.NodeEditorValueOutOfBoundsAction {
            return this.getConfigData().nodeEditorValueOutOfBoundsAction ?? Config.defaults.nodeEditorValueOutOfBoundsAction;
        }
        public set nodeEditorValueOutOfBoundsAction(value: ConfigConstants.NodeEditorValueOutOfBoundsAction | undefined) {
            this.saveChanges({ nodeEditorValueOutOfBoundsAction: value ?? Config.defaults.nodeEditorValueOutOfBoundsAction });
        }
        /**
         * Whether or not to show the native FPS counter.
         *
         * Requires a restart to take effect.
         *
         * @default false
         */
        public get showNativeFpsCounter(): boolean {
            return this.getConfigData().showNativeFpsCounter ?? Config.defaults.showNativeFpsCounter;
        }
        public set showNativeFpsCounter(value: boolean | undefined) {
            this.saveChanges({ showNativeFpsCounter: value ?? Config.defaults.showNativeFpsCounter });
        }
        /**
         * Whether or not to enable the performance graphs.
         *
         * Requires a restart or page reload to take effect.
         *
         * @default false
         */
        public get enablePerfGraphs(): boolean {
            return this.getConfigData().enablePerfGraphs ?? Config.defaults.enablePerfGraphs;
        }
        public set enablePerfGraphs(value: boolean | undefined) {
            this.saveChanges({ enablePerfGraphs: value ?? Config.defaults.enablePerfGraphs });
        }
        /**
         * Whether or not to disable the 60 FPS frame rate limit.
         *
         * Requires a restart to take effect.
         *
         * @default false
         */
        public get disableFrameRateLimit(): boolean {
            return this.getConfigData().disableFrameRateLimit ?? Config.defaults.disableFrameRateLimit;
        }
        public set disableFrameRateLimit(value: boolean | undefined) {
            this.saveChanges({ disableFrameRateLimit: value ?? Config.defaults.disableFrameRateLimit });
        }
        /**
         * Whether or not to try to automatically update the app when a new version is available.
         *
         * Requires a restart to take effect.
         *
         * @platform darwin,win32
         *
         * @default true
         */
        public get autoUpdateEnabled(): boolean {
            return this.getConfigData().autoUpdateEnabled ?? Config.defaults.autoUpdateEnabled;
        }
        public set autoUpdateEnabled(value: boolean | undefined) {
            this.saveChanges({ autoUpdateEnabled: value ?? Config.defaults.autoUpdateEnabled });
        }
        /**
         * The locale to use.
         *
         * @default "auto"
         */
        public get locale(): "auto" | LocaleID {
            return this.getConfigData().locale ?? Config.defaults.locale;
        }
        public set locale(value: "auto" | LocaleID | undefined) {
            this.saveChanges({ locale: value ?? Config.defaults.locale });
        }
        /**
         * The volume options.
         *
         * Each category *should* be between 0 and 100 (inclusive).
         *
         * @readonly
         */
        public readonly volume: VolumeConfig = new VolumeConfig(this);
        /**
         * The views options.
         *
         * @readonly
         */
        public readonly views: ViewsConfig = new ViewsConfig(this);
        /**
         * Constants for properties of the config.
         *
         * These are not settings.
         */
        public readonly constants: typeof ConfigConstants = ConfigConstants;
    }
    type SubConfigValueTypes = (typeof subConfigValueClasses)[number]["prototype"];
    /**
     * The volume config.
     */
    class VolumeConfig implements VolumeConfigBase {
        /**
         * The config that this volume config belongs to.
         *
         * @readonly
         */
        readonly #config: Config;
        /**
         * Creates a new volume config.
         *
         * @param config The config that this volume config belongs to.
         */
        public constructor(config: Config) {
            this.#config = config;
        }
        /**
         * The master volume.
         *
         * @default 100
         */
        public get master(): number {
            return this.#config.getConfigData().volume?.master ?? Config.defaults.volume.master;
        }
        public set master(value: number | undefined) {
            this.#config.saveChanges({ volume: { master: value ?? Config.defaults.volume.master } });
        }
        /**
         * The UI volume.
         *
         * @default 100
         */
        public get ui(): number {
            return this.#config.getConfigData().volume?.ui ?? Config.defaults.volume.ui;
        }
        public set ui(value: number | undefined) {
            this.#config.saveChanges({ volume: { ui: value ?? Config.defaults.volume.ui } });
        }
    }
    /**
     * The volume config.
     */
    class ViewsConfig implements Partial<ViewsConfigBase> {
        /**
         * The config that this volume config belongs to.
         *
         * @readonly
         */
        readonly #config: Config;
        /**
         * Creates a new volume config.
         *
         * @param config The config that this volume config belongs to.
         */
        public constructor(config: Config) {
            this.#config = config;
        }
        public readonly players = new (class PlayersViewConfig extends DeepSubConfig<ViewsConfig> {
            public get mode(): ConfigConstants.views.Players.PlayersTabMode {
                return this[DeepSubConfig_configSymbol].#config.getConfigData().views?.players?.mode ?? Config.defaults.views.players.mode;
            }
            public set mode(value: ConfigConstants.views.Players.PlayersTabMode | undefined) {
                this[DeepSubConfig_configSymbol].#config.saveChanges({ views: { players: { mode: value ?? Config.defaults.views.players.mode } } });
            }
            // eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- This is necessary.
            public readonly modeSettings = new ((() => {
                const subConfigClassSymbol: unique symbol = Symbol.for("PlayersViewConfig_ModeSettings_subConfig");
                class PlayersViewConfig_ModeSettings
                    extends DeepSubConfig<PlayersViewConfig>
                    implements Record<ConfigConstants.views.Players.PlayersTabMode, (typeof subConfigValueClasses)[number]["prototype"]>
                {
                    public static readonly __subConfigClassSymbol__: symbol = subConfigClassSymbol;
                    // eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- This is necessary.
                    public static readonly [subConfigClassSymbol] = (() => {
                        abstract class PlayersViewConfig_ModeSettings_SubConfig<
                            T extends ConfigConstants.views.Players.PlayersTabMode,
                            M extends (typeof ConfigConstants.views.Players.playersTabModeToSectionIDs)[T] =
                                (typeof ConfigConstants.views.Players.playersTabModeToSectionIDs)[T],
                            HasNullSection extends null extends M[number] ? true : false = null extends M[number] ? true : false,
                            HasNonNullSection extends Extract<M[number], string> extends never ? false : true = Extract<M[number], string> extends never ? false
                            :   true,
                        > extends DeepSubConfig<PlayersViewConfig_ModeSettings> {
                            public readonly modes: M;
                            public constructor(
                                config: PlayersViewConfig_ModeSettings,
                                public readonly mode: T
                            ) {
                                super(config);
                                this.modes = ConfigConstants.views.Players.playersTabModeToSectionIDs[mode] as M;
                            }
                            public get columns(): HasNullSection extends true ?
                                (typeof ConfigConstants.views.Players.playersTabModeToColumnIDs)[Extract<
                                    ConfigConstants.views.Players.PlayersTabSectionModeFromPlayersTabModeAndSectionID<T, M[number]>,
                                    keyof typeof ConfigConstants.views.Players.playersTabModeToColumnIDs
                                >][number][]
                            :   never {
                                if ((this.modes as M[number][]).includes(null)) {
                                    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
                                    return (
                                        (
                                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData()
                                                .views?.players?.modeSettings?.[this.mode] as any
                                        )?.columns ?? // eslint-disable-line @typescript-eslint/no-unsafe-member-access
                                        (
                                            Config.defaults.views.players.modeSettings[this.mode] as unknown as Extract<
                                                (typeof Config)["defaults"]["views"]["players"]["modeSettings"][T],
                                                { columns: any }
                                            >
                                        ).columns
                                    );
                                }
                                return void 0 as never;
                            }
                            public set columns(
                                value: HasNullSection extends true ?
                                    (typeof ConfigConstants.views.Players.playersTabModeToColumnIDs)[Extract<
                                        ConfigConstants.views.Players.PlayersTabSectionModeFromPlayersTabModeAndSectionID<T, M[number]>,
                                        keyof typeof ConfigConstants.views.Players.playersTabModeToColumnIDs
                                    >][number][]
                                :   never
                            ) {
                                if ((this.modes as M[number][]).includes(null)) {
                                    this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                        views: { players: { modeSettings: { [this.mode]: { columns: value } } } },
                                    });
                                }
                            }
                            public abstract readonly sections: HasNonNullSection extends true ?
                                DeepSubConfig<any> & {
                                    [K in NonNullable<M[number]>]: DeepSubConfig<any> & {
                                        columns: (typeof ConfigConstants.views.Players.playersTabModeToColumnIDs)[Extract<
                                            ConfigConstants.views.Players.PlayersTabSectionModeFromPlayersTabModeAndSectionID<T, NonNullable<M[number]>>,
                                            keyof typeof ConfigConstants.views.Players.playersTabModeToColumnIDs
                                        >][number][];
                                    };
                                }
                            :   never;
                        }
                        return PlayersViewConfig_ModeSettings_SubConfig;
                    })();
                    public readonly simple = new (class PlayersViewConfig_ModeSettings_simple extends PlayersViewConfig_ModeSettings[
                        subConfigClassSymbol
                    ]<"simple"> {
                        declare public readonly sections: never;
                    })(this, "simple");
                    public readonly raw = new (class PlayersViewConfig_ModeSettings_raw extends PlayersViewConfig_ModeSettings[subConfigClassSymbol]<"raw"> {
                        public readonly sections = new (class PlayersViewConfig_ModeSettings_raw_sections
                            extends DeepSubConfig<PlayersViewConfig_ModeSettings_raw>
                            implements
                                Extract<
                                    {
                                        [K in (typeof ConfigConstants.views.Players.playersTabModeToSectionIDs)["raw"][number]]: DeepSubConfig<PlayersViewConfig_ModeSettings_raw_sections> & {
                                            columns: (typeof ConfigConstants.views.Players.playersTabModeToColumnIDs)[Extract<
                                                ConfigConstants.views.Players.PlayersTabSectionModeFromPlayersTabModeAndSectionID<
                                                    "raw",
                                                    (typeof ConfigConstants.views.Players.playersTabModeToSectionIDs)["raw"][number]
                                                >,
                                                keyof typeof ConfigConstants.views.Players.playersTabModeToColumnIDs
                                            >][number][];
                                        };
                                    },
                                    any
                                >
                        {
                            public readonly client =
                                new (class PlayersViewConfig_ModeSettings_raw_sections_client extends DeepSubConfig<PlayersViewConfig_ModeSettings_raw_sections> {
                                    public get columns(): (typeof ConfigConstants.views.Players.playersTabModeToColumnIDs)[Extract<
                                        ConfigConstants.views.Players.PlayersTabSectionModeFromPlayersTabModeAndSectionID<"raw", "client">,
                                        keyof typeof ConfigConstants.views.Players.playersTabModeToColumnIDs
                                    >][number][] {
                                        return (
                                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][
                                                DeepSubConfig_configSymbol
                                            ][DeepSubConfig_configSymbol].#config.getConfigData().views?.players?.modeSettings?.raw?.sections?.client
                                                ?.columns ?? Config.defaults.views.players.modeSettings.raw.sections.client.columns
                                        );
                                    }
                                    public set columns(
                                        value:
                                            | (typeof ConfigConstants.views.Players.playersTabModeToColumnIDs)[Extract<
                                                  ConfigConstants.views.Players.PlayersTabSectionModeFromPlayersTabModeAndSectionID<"raw", "client">,
                                                  keyof typeof ConfigConstants.views.Players.playersTabModeToColumnIDs
                                              >][number][]
                                            | undefined
                                    ) {
                                        this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][
                                            DeepSubConfig_configSymbol
                                        ].#config.saveChanges({
                                            views: {
                                                players: {
                                                    modeSettings: {
                                                        raw: {
                                                            sections: {
                                                                client: { columns: value },
                                                            },
                                                        },
                                                    },
                                                },
                                            },
                                        });
                                    }
                                })(this);
                            public readonly server =
                                new (class PlayersViewConfig_ModeSettings_raw_sections_client extends DeepSubConfig<PlayersViewConfig_ModeSettings_raw_sections> {
                                    public get columns(): (typeof ConfigConstants.views.Players.playersTabModeToColumnIDs)[Extract<
                                        ConfigConstants.views.Players.PlayersTabSectionModeFromPlayersTabModeAndSectionID<"raw", "server">,
                                        keyof typeof ConfigConstants.views.Players.playersTabModeToColumnIDs
                                    >][number][] {
                                        return (
                                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][
                                                DeepSubConfig_configSymbol
                                            ][DeepSubConfig_configSymbol].#config.getConfigData().views?.players?.modeSettings?.raw?.sections?.server
                                                ?.columns ?? Config.defaults.views.players.modeSettings.raw.sections.server.columns
                                        );
                                    }
                                    public set columns(
                                        value:
                                            | (typeof ConfigConstants.views.Players.playersTabModeToColumnIDs)[Extract<
                                                  ConfigConstants.views.Players.PlayersTabSectionModeFromPlayersTabModeAndSectionID<"raw", "server">,
                                                  keyof typeof ConfigConstants.views.Players.playersTabModeToColumnIDs
                                              >][number][]
                                            | undefined
                                    ) {
                                        this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][
                                            DeepSubConfig_configSymbol
                                        ].#config.saveChanges({
                                            views: {
                                                players: {
                                                    modeSettings: {
                                                        raw: {
                                                            sections: {
                                                                server: { columns: value },
                                                            },
                                                        },
                                                    },
                                                },
                                            },
                                        });
                                    }
                                })(this);
                        })(this);
                        /**
                         * The search mode.
                         *
                         * - `grouped`: Grouped search mode, not yet implemented.
                         * - `client`: Client search mode, searches the client keys.
                         * - `server`: Server search mode, searches the server keys.
                         */
                        public get searchMode(): ConfigConstants.views.Players.RawTabMode_SearchMode {
                            return (
                                this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData().views?.players
                                    ?.modeSettings?.raw?.searchMode ?? Config.defaults.views.players.modeSettings.raw.searchMode
                            );
                        }
                        public set searchMode(value: ConfigConstants.views.Players.RawTabMode_SearchMode | undefined) {
                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                views: {
                                    players: {
                                        modeSettings: {
                                            raw: {
                                                searchMode: value,
                                            },
                                        },
                                    },
                                },
                            });
                        }
                    })(this, "raw");
                }
                return PlayersViewConfig_ModeSettings;
            })())(this);
        })(this);
        public readonly entities = new (class EntitiesViewConfig extends DeepSubConfig<ViewsConfig> {
            public get mode(): ConfigConstants.views.Entities.EntitiesTabMode {
                return this[DeepSubConfig_configSymbol].#config.getConfigData().views?.entities?.mode ?? Config.defaults.views.entities.mode;
            }
            public set mode(value: ConfigConstants.views.Entities.EntitiesTabMode | undefined) {
                this[DeepSubConfig_configSymbol].#config.saveChanges({ views: { entities: { mode: value ?? Config.defaults.views.entities.mode } } });
            }
            // eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- This is necessary.
            public readonly modeSettings = new ((() => {
                const subConfigClassSymbol: unique symbol = Symbol.for("EntitiesViewConfig_ModeSettings_subConfig");
                class EntitiesViewConfig_ModeSettings
                    extends DeepSubConfig<EntitiesViewConfig>
                    implements Record<ConfigConstants.views.Entities.EntitiesTabMode, (typeof subConfigValueClasses)[number]["prototype"]>
                {
                    public static readonly __subConfigClassSymbol__: symbol = subConfigClassSymbol;
                    // eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- This is necessary.
                    public static readonly [subConfigClassSymbol] = (() => {
                        abstract class EntitiesViewConfig_ModeSettings_SubConfig<
                            T extends ConfigConstants.views.Entities.EntitiesTabMode,
                            M extends (typeof ConfigConstants.views.Entities.entitiesTabModeToSectionIDs)[T] =
                                (typeof ConfigConstants.views.Entities.entitiesTabModeToSectionIDs)[T],
                            HasNullSection extends null extends M[number] ? true : false = null extends M[number] ? true : false,
                            HasNonNullSection extends Extract<M[number], string> extends never ? false : true = Extract<M[number], string> extends never ? false
                            :   true,
                        > extends DeepSubConfig<EntitiesViewConfig_ModeSettings> {
                            public readonly modes: M;
                            public constructor(
                                config: EntitiesViewConfig_ModeSettings,
                                public readonly mode: T
                            ) {
                                super(config);
                                this.modes = ConfigConstants.views.Entities.entitiesTabModeToSectionIDs[mode] as M;
                            }
                            public get columns(): HasNullSection extends true ?
                                (typeof ConfigConstants.views.Entities.entitiesTabModeToColumnIDs)[Extract<
                                    ConfigConstants.views.Entities.EntitiesTabSectionModeFromEntitiesTabModeAndSectionID<T, M[number]>,
                                    keyof typeof ConfigConstants.views.Entities.entitiesTabModeToColumnIDs
                                >][number][]
                            :   never {
                                if ((this.modes as M[number][]).includes(null)) {
                                    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
                                    return (
                                        (
                                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData()
                                                .views?.entities?.modeSettings?.[this.mode] as any
                                        )?.columns ?? // eslint-disable-line @typescript-eslint/no-unsafe-member-access
                                        (
                                            Config.defaults.views.entities.modeSettings[this.mode] as unknown as Extract<
                                                (typeof Config)["defaults"]["views"]["entities"]["modeSettings"][T],
                                                { columns: any }
                                            >
                                        ).columns
                                    );
                                }
                                return void 0 as never;
                            }
                            public set columns(
                                value: HasNullSection extends true ?
                                    (typeof ConfigConstants.views.Entities.entitiesTabModeToColumnIDs)[Extract<
                                        ConfigConstants.views.Entities.EntitiesTabSectionModeFromEntitiesTabModeAndSectionID<T, M[number]>,
                                        keyof typeof ConfigConstants.views.Entities.entitiesTabModeToColumnIDs
                                    >][number][]
                                :   never
                            ) {
                                if ((this.modes as M[number][]).includes(null)) {
                                    this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                        views: { entities: { modeSettings: { [this.mode]: { columns: value } } } },
                                    });
                                }
                            }
                            public abstract readonly sections: HasNonNullSection extends true ?
                                DeepSubConfig<any> & {
                                    [K in NonNullable<M[number]>]: DeepSubConfig<any> & {
                                        columns: (typeof ConfigConstants.views.Entities.entitiesTabModeToColumnIDs)[Extract<
                                            ConfigConstants.views.Entities.EntitiesTabSectionModeFromEntitiesTabModeAndSectionID<T, NonNullable<M[number]>>,
                                            keyof typeof ConfigConstants.views.Entities.entitiesTabModeToColumnIDs
                                        >][number][];
                                    };
                                }
                            :   never;
                        }
                        return EntitiesViewConfig_ModeSettings_SubConfig;
                    })();
                    public readonly simple = new (class EntitiesViewConfig_ModeSettings_simple extends EntitiesViewConfig_ModeSettings[
                        subConfigClassSymbol
                    ]<"simple"> {
                        declare public readonly sections: never;
                    })(this, "simple");
                }
                return EntitiesViewConfig_ModeSettings;
            })())(this);
        })(this);
        public readonly maps = new (class MapsViewConfig extends DeepSubConfig<ViewsConfig> {
            public get mode(): ConfigConstants.views.Maps.MapsTabMode {
                return this[DeepSubConfig_configSymbol].#config.getConfigData().views?.maps?.mode ?? Config.defaults.views.maps.mode;
            }
            public set mode(value: ConfigConstants.views.Maps.MapsTabMode | undefined) {
                this[DeepSubConfig_configSymbol].#config.saveChanges({ views: { maps: { mode: value ?? Config.defaults.views.maps.mode } } });
            }
            // eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- This is necessary.
            public readonly modeSettings = new ((() => {
                const subConfigClassSymbol: unique symbol = Symbol.for("MapsViewConfig_ModeSettings_subConfig");
                class MapsViewConfig_ModeSettings
                    extends DeepSubConfig<MapsViewConfig>
                    implements Record<ConfigConstants.views.Maps.MapsTabMode, (typeof subConfigValueClasses)[number]["prototype"]>
                {
                    public static readonly __subConfigClassSymbol__: symbol = subConfigClassSymbol;
                    // eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- This is necessary.
                    public static readonly [subConfigClassSymbol] = (() => {
                        abstract class MapsViewConfig_ModeSettings_SubConfig<
                            T extends ConfigConstants.views.Maps.MapsTabMode,
                            M extends (typeof ConfigConstants.views.Maps.mapsTabModeToSectionIDs)[T] =
                                (typeof ConfigConstants.views.Maps.mapsTabModeToSectionIDs)[T],
                            HasNullSection extends null extends M[number] ? true : false = null extends M[number] ? true : false,
                            HasNonNullSection extends Extract<M[number], string> extends never ? false : true = Extract<M[number], string> extends never ? false
                            :   true,
                        > extends DeepSubConfig<MapsViewConfig_ModeSettings> {
                            public readonly modes: M;
                            public constructor(
                                config: MapsViewConfig_ModeSettings,
                                public readonly mode: T
                            ) {
                                super(config);
                                this.modes = ConfigConstants.views.Maps.mapsTabModeToSectionIDs[mode] as M;
                            }
                            public get columns(): HasNullSection extends true ?
                                (typeof ConfigConstants.views.Maps.mapsTabModeToColumnIDs)[Extract<
                                    ConfigConstants.views.Maps.MapsTabSectionModeFromMapsTabModeAndSectionID<T, M[number]>,
                                    keyof typeof ConfigConstants.views.Maps.mapsTabModeToColumnIDs
                                >][number][]
                            :   never {
                                if ((this.modes as M[number][]).includes(null)) {
                                    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
                                    return (
                                        (
                                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData()
                                                .views?.maps?.modeSettings?.[this.mode] as any
                                        )?.columns ?? // eslint-disable-line @typescript-eslint/no-unsafe-member-access
                                        (
                                            Config.defaults.views.maps.modeSettings[this.mode] as unknown as Extract<
                                                (typeof Config)["defaults"]["views"]["maps"]["modeSettings"][T],
                                                { columns: any }
                                            >
                                        ).columns
                                    );
                                }
                                return void 0 as never;
                            }
                            public set columns(
                                value: HasNullSection extends true ?
                                    (typeof ConfigConstants.views.Maps.mapsTabModeToColumnIDs)[Extract<
                                        ConfigConstants.views.Maps.MapsTabSectionModeFromMapsTabModeAndSectionID<T, M[number]>,
                                        keyof typeof ConfigConstants.views.Maps.mapsTabModeToColumnIDs
                                    >][number][]
                                :   never
                            ) {
                                if ((this.modes as M[number][]).includes(null)) {
                                    this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                        views: { maps: { modeSettings: { [this.mode]: { columns: value } } } },
                                    });
                                }
                            }
                            public abstract readonly sections: HasNonNullSection extends true ?
                                DeepSubConfig<any> & {
                                    [K in NonNullable<M[number]>]: DeepSubConfig<any> & {
                                        columns: (typeof ConfigConstants.views.Maps.mapsTabModeToColumnIDs)[Extract<
                                            ConfigConstants.views.Maps.MapsTabSectionModeFromMapsTabModeAndSectionID<T, NonNullable<M[number]>>,
                                            keyof typeof ConfigConstants.views.Maps.mapsTabModeToColumnIDs
                                        >][number][];
                                    };
                                }
                            :   never;
                        }
                        return MapsViewConfig_ModeSettings_SubConfig;
                    })();
                    public readonly simple = new (class MapsViewConfig_ModeSettings_simple extends MapsViewConfig_ModeSettings[subConfigClassSymbol]<"simple"> {
                        declare public readonly sections: never;
                    })(this, "simple");
                }
                return MapsViewConfig_ModeSettings;
            })())(this);
        })(this);
        public readonly ticks = new (class TicksViewConfig extends DeepSubConfig<ViewsConfig> {
            public get mode(): ConfigConstants.views.Ticks.TicksTabMode {
                return this[DeepSubConfig_configSymbol].#config.getConfigData().views?.ticks?.mode ?? Config.defaults.views.ticks.mode;
            }
            public set mode(value: ConfigConstants.views.Ticks.TicksTabMode | undefined) {
                this[DeepSubConfig_configSymbol].#config.saveChanges({ views: { ticks: { mode: value ?? Config.defaults.views.ticks.mode } } });
            }
            // eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- This is necessary.
            public readonly modeSettings = new ((() => {
                const subConfigClassSymbol: unique symbol = Symbol.for("TicksViewConfig_ModeSettings_subConfig");
                class TicksViewConfig_ModeSettings
                    extends DeepSubConfig<TicksViewConfig>
                    implements Record<ConfigConstants.views.Ticks.TicksTabMode, (typeof subConfigValueClasses)[number]["prototype"]>
                {
                    public static readonly __subConfigClassSymbol__: symbol = subConfigClassSymbol;
                    // eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- This is necessary.
                    public static readonly [subConfigClassSymbol] = (() => {
                        abstract class TicksViewConfig_ModeSettings_SubConfig<
                            T extends ConfigConstants.views.Ticks.TicksTabMode,
                            M extends (typeof ConfigConstants.views.Ticks.ticksTabModeToSectionIDs)[T] =
                                (typeof ConfigConstants.views.Ticks.ticksTabModeToSectionIDs)[T],
                            HasNullSection extends null extends M[number] ? true : false = null extends M[number] ? true : false,
                            HasNonNullSection extends Extract<M[number], string> extends never ? false : true = Extract<M[number], string> extends never ? false
                            :   true,
                        > extends DeepSubConfig<TicksViewConfig_ModeSettings> {
                            public readonly modes: M;
                            public constructor(
                                config: TicksViewConfig_ModeSettings,
                                public readonly mode: T
                            ) {
                                super(config);
                                this.modes = ConfigConstants.views.Ticks.ticksTabModeToSectionIDs[mode] as M;
                            }
                            public get columns(): HasNullSection extends true ?
                                (typeof ConfigConstants.views.Ticks.ticksTabModeToColumnIDs)[Extract<
                                    ConfigConstants.views.Ticks.TicksTabSectionModeFromTicksTabModeAndSectionID<T, M[number]>,
                                    keyof typeof ConfigConstants.views.Ticks.ticksTabModeToColumnIDs
                                >][number][]
                            :   never {
                                if ((this.modes as M[number][]).includes(null as never)) {
                                    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
                                    return (
                                        (
                                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData()
                                                .views?.ticks?.modeSettings?.[this.mode] as any
                                        )?.columns ?? // eslint-disable-line @typescript-eslint/no-unsafe-member-access
                                        (
                                            Config.defaults.views.ticks.modeSettings[this.mode] as unknown as Extract<
                                                (typeof Config)["defaults"]["views"]["ticks"]["modeSettings"][T],
                                                { columns: any }
                                            >
                                        ).columns
                                    );
                                }
                                return void 0 as never;
                            }
                            public set columns(
                                value: HasNullSection extends true ?
                                    (typeof ConfigConstants.views.Ticks.ticksTabModeToColumnIDs)[Extract<
                                        ConfigConstants.views.Ticks.TicksTabSectionModeFromTicksTabModeAndSectionID<T, M[number]>,
                                        keyof typeof ConfigConstants.views.Ticks.ticksTabModeToColumnIDs
                                    >][number][]
                                :   never
                            ) {
                                if ((this.modes as M[number][]).includes(null as never)) {
                                    this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                        views: { ticks: { modeSettings: { [this.mode]: { columns: value } } } },
                                    });
                                }
                            }
                            public abstract readonly sections: HasNonNullSection extends true ?
                                DeepSubConfig<any> & {
                                    [K in NonNullable<M[number]>]: DeepSubConfig<any> & {
                                        columns: (typeof ConfigConstants.views.Ticks.ticksTabModeToColumnIDs)[Extract<
                                            ConfigConstants.views.Ticks.TicksTabSectionModeFromTicksTabModeAndSectionID<T, NonNullable<M[number]>>,
                                            keyof typeof ConfigConstants.views.Ticks.ticksTabModeToColumnIDs
                                        >][number][];
                                    };
                                }
                            :   never;
                        }
                        return TicksViewConfig_ModeSettings_SubConfig;
                    })();
                    public readonly simple = new (class TicksViewConfig_ModeSettings_simple extends TicksViewConfig_ModeSettings[
                        subConfigClassSymbol
                    ]<"simple"> {
                        public readonly sections = new (class TicksViewConfig_ModeSettings_simple_sections
                            extends DeepSubConfig<TicksViewConfig_ModeSettings_simple>
                            implements
                                Extract<
                                    {
                                        [K in (typeof ConfigConstants.views.Ticks.ticksTabModeToSectionIDs)["simple"][number]]: DeepSubConfig<TicksViewConfig_ModeSettings_simple_sections> & {
                                            columns: (typeof ConfigConstants.views.Ticks.ticksTabModeToColumnIDs)[Extract<
                                                ConfigConstants.views.Ticks.TicksTabSectionModeFromTicksTabModeAndSectionID<
                                                    "simple",
                                                    (typeof ConfigConstants.views.Ticks.ticksTabModeToSectionIDs)["simple"][number]
                                                >,
                                                keyof typeof ConfigConstants.views.Ticks.ticksTabModeToColumnIDs
                                            >][number][];
                                        };
                                    },
                                    any
                                >
                        {
                            public readonly randomTicks =
                                new (class TicksViewConfig_ModeSettings_simple_sections_randomTicks extends DeepSubConfig<TicksViewConfig_ModeSettings_simple_sections> {
                                    public get columns(): (typeof ConfigConstants.views.Ticks.ticksTabModeToColumnIDs)[Extract<
                                        ConfigConstants.views.Ticks.TicksTabSectionModeFromTicksTabModeAndSectionID<"simple", "randomTicks">,
                                        keyof typeof ConfigConstants.views.Ticks.ticksTabModeToColumnIDs
                                    >][number][] {
                                        return (
                                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][
                                                DeepSubConfig_configSymbol
                                            ][DeepSubConfig_configSymbol].#config.getConfigData().views?.ticks?.modeSettings?.simple?.sections?.randomTicks
                                                ?.columns ?? Config.defaults.views.ticks.modeSettings.simple.sections.randomTicks.columns
                                        );
                                    }
                                    public set columns(
                                        value:
                                            | (typeof ConfigConstants.views.Ticks.ticksTabModeToColumnIDs)[Extract<
                                                  ConfigConstants.views.Ticks.TicksTabSectionModeFromTicksTabModeAndSectionID<"simple", "randomTicks">,
                                                  keyof typeof ConfigConstants.views.Ticks.ticksTabModeToColumnIDs
                                              >][number][]
                                            | undefined
                                    ) {
                                        this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][
                                            DeepSubConfig_configSymbol
                                        ].#config.saveChanges({
                                            views: {
                                                ticks: {
                                                    modeSettings: {
                                                        simple: {
                                                            sections: {
                                                                randomTicks: { columns: value },
                                                            },
                                                        },
                                                    },
                                                },
                                            },
                                        });
                                    }
                                })(this);
                            public readonly pendingTicks =
                                new (class TicksViewConfig_ModeSettings_simple_sections_pendingTicks extends DeepSubConfig<TicksViewConfig_ModeSettings_simple_sections> {
                                    public get columns(): (typeof ConfigConstants.views.Ticks.ticksTabModeToColumnIDs)[Extract<
                                        ConfigConstants.views.Ticks.TicksTabSectionModeFromTicksTabModeAndSectionID<"simple", "pendingTicks">,
                                        keyof typeof ConfigConstants.views.Ticks.ticksTabModeToColumnIDs
                                    >][number][] {
                                        return (
                                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][
                                                DeepSubConfig_configSymbol
                                            ][DeepSubConfig_configSymbol].#config.getConfigData().views?.ticks?.modeSettings?.simple?.sections?.pendingTicks
                                                ?.columns ?? Config.defaults.views.ticks.modeSettings.simple.sections.pendingTicks.columns
                                        );
                                    }
                                    public set columns(
                                        value:
                                            | (typeof ConfigConstants.views.Ticks.ticksTabModeToColumnIDs)[Extract<
                                                  ConfigConstants.views.Ticks.TicksTabSectionModeFromTicksTabModeAndSectionID<"simple", "pendingTicks">,
                                                  keyof typeof ConfigConstants.views.Ticks.ticksTabModeToColumnIDs
                                              >][number][]
                                            | undefined
                                    ) {
                                        this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][
                                            DeepSubConfig_configSymbol
                                        ].#config.saveChanges({
                                            views: {
                                                ticks: {
                                                    modeSettings: {
                                                        simple: {
                                                            sections: {
                                                                pendingTicks: { columns: value },
                                                            },
                                                        },
                                                    },
                                                },
                                            },
                                        });
                                    }
                                })(this);
                        })(this);
                    })(this, "simple");
                }
                return TicksViewConfig_ModeSettings;
            })())(this);
        })(this);
        public readonly tickingAreas = new (class TickingAreasViewConfig extends DeepSubConfig<ViewsConfig> {
            public get mode(): ConfigConstants.views.TickingAreas.TickingAreasTabMode {
                return this[DeepSubConfig_configSymbol].#config.getConfigData().views?.tickingAreas?.mode ?? Config.defaults.views.tickingAreas.mode;
            }
            public set mode(value: ConfigConstants.views.TickingAreas.TickingAreasTabMode | undefined) {
                this[DeepSubConfig_configSymbol].#config.saveChanges({ views: { tickingAreas: { mode: value ?? Config.defaults.views.tickingAreas.mode } } });
            }
            // eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- This is necessary.
            public readonly modeSettings = new ((() => {
                const subConfigClassSymbol: unique symbol = Symbol.for("TickingAreasViewConfig_ModeSettings_subConfig");
                class TickingAreasViewConfig_ModeSettings
                    extends DeepSubConfig<TickingAreasViewConfig>
                    implements Record<ConfigConstants.views.TickingAreas.TickingAreasTabMode, (typeof subConfigValueClasses)[number]["prototype"]>
                {
                    public static readonly __subConfigClassSymbol__: symbol = subConfigClassSymbol;
                    // eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- This is necessary.
                    public static readonly [subConfigClassSymbol] = (() => {
                        abstract class TickingAreasViewConfig_ModeSettings_SubConfig<
                            T extends ConfigConstants.views.TickingAreas.TickingAreasTabMode,
                            M extends (typeof ConfigConstants.views.TickingAreas.tickingAreasTabModeToSectionIDs)[T] =
                                (typeof ConfigConstants.views.TickingAreas.tickingAreasTabModeToSectionIDs)[T],
                            HasNullSection extends null extends M[number] ? true : false = null extends M[number] ? true : false,
                            HasNonNullSection extends Extract<M[number], string> extends never ? false : true = Extract<M[number], string> extends never ? false
                            :   true,
                        > extends DeepSubConfig<TickingAreasViewConfig_ModeSettings> {
                            public readonly modes: M;
                            public constructor(
                                config: TickingAreasViewConfig_ModeSettings,
                                public readonly mode: T
                            ) {
                                super(config);
                                this.modes = ConfigConstants.views.TickingAreas.tickingAreasTabModeToSectionIDs[mode] as M;
                            }
                            public get columns(): HasNullSection extends true ?
                                (typeof ConfigConstants.views.TickingAreas.tickingAreasTabModeToColumnIDs)[Extract<
                                    ConfigConstants.views.TickingAreas.TickingAreasTabSectionModeFromTickingAreasTabModeAndSectionID<T, M[number]>,
                                    keyof typeof ConfigConstants.views.TickingAreas.tickingAreasTabModeToColumnIDs
                                >][number][]
                            :   never {
                                if ((this.modes as M[number][]).includes(null)) {
                                    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
                                    return (
                                        (
                                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData()
                                                .views?.tickingAreas?.modeSettings?.[this.mode] as any
                                        )?.columns ?? // eslint-disable-line @typescript-eslint/no-unsafe-member-access
                                        (
                                            Config.defaults.views.tickingAreas.modeSettings[this.mode] as unknown as Extract<
                                                (typeof Config)["defaults"]["views"]["tickingAreas"]["modeSettings"][T],
                                                { columns: any }
                                            >
                                        ).columns
                                    );
                                }
                                return void 0 as never;
                            }
                            public set columns(
                                value: HasNullSection extends true ?
                                    (typeof ConfigConstants.views.TickingAreas.tickingAreasTabModeToColumnIDs)[Extract<
                                        ConfigConstants.views.TickingAreas.TickingAreasTabSectionModeFromTickingAreasTabModeAndSectionID<T, M[number]>,
                                        keyof typeof ConfigConstants.views.TickingAreas.tickingAreasTabModeToColumnIDs
                                    >][number][]
                                :   never
                            ) {
                                if ((this.modes as M[number][]).includes(null)) {
                                    this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                        views: { tickingAreas: { modeSettings: { [this.mode]: { columns: value } } } },
                                    });
                                }
                            }
                            public abstract readonly sections: HasNonNullSection extends true ?
                                DeepSubConfig<any> & {
                                    [K in NonNullable<M[number]>]: DeepSubConfig<any> & {
                                        columns: (typeof ConfigConstants.views.TickingAreas.tickingAreasTabModeToColumnIDs)[Extract<
                                            ConfigConstants.views.TickingAreas.TickingAreasTabSectionModeFromTickingAreasTabModeAndSectionID<
                                                T,
                                                NonNullable<M[number]>
                                            >,
                                            keyof typeof ConfigConstants.views.TickingAreas.tickingAreasTabModeToColumnIDs
                                        >][number][];
                                    };
                                }
                            :   never;
                        }
                        return TickingAreasViewConfig_ModeSettings_SubConfig;
                    })();
                    public readonly simple = new (class TickingAreasViewConfig_ModeSettings_simple extends TickingAreasViewConfig_ModeSettings[
                        subConfigClassSymbol
                    ]<"simple"> {
                        declare public readonly sections: never;
                    })(this, "simple");
                }
                return TickingAreasViewConfig_ModeSettings;
            })())(this);
        })(this);
        public readonly structures = new (class StructuresViewConfig extends DeepSubConfig<ViewsConfig> {
            public get mode(): ConfigConstants.views.Structures.StructuresTabMode {
                return this[DeepSubConfig_configSymbol].#config.getConfigData().views?.structures?.mode ?? Config.defaults.views.structures.mode;
            }
            public set mode(value: ConfigConstants.views.Structures.StructuresTabMode | undefined) {
                this[DeepSubConfig_configSymbol].#config.saveChanges({ views: { structures: { mode: value ?? Config.defaults.views.structures.mode } } });
            }
            // eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- This is necessary.
            public readonly modeSettings = new ((() => {
                const subConfigClassSymbol: unique symbol = Symbol.for("StructuresViewConfig_ModeSettings_subConfig");
                class StructuresViewConfig_ModeSettings
                    extends DeepSubConfig<StructuresViewConfig>
                    implements Record<ConfigConstants.views.Structures.StructuresTabMode, (typeof subConfigValueClasses)[number]["prototype"]>
                {
                    public static readonly __subConfigClassSymbol__: symbol = subConfigClassSymbol;
                    // eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- This is necessary.
                    public static readonly [subConfigClassSymbol] = (() => {
                        abstract class StructuresViewConfig_ModeSettings_SubConfig<
                            T extends ConfigConstants.views.Structures.StructuresTabMode,
                            M extends (typeof ConfigConstants.views.Structures.structuresTabModeToSectionIDs)[T] =
                                (typeof ConfigConstants.views.Structures.structuresTabModeToSectionIDs)[T],
                            HasNullSection extends null extends M[number] ? true : false = null extends M[number] ? true : false,
                            HasNonNullSection extends Extract<M[number], string> extends never ? false : true = Extract<M[number], string> extends never ? false
                            :   true,
                        > extends DeepSubConfig<StructuresViewConfig_ModeSettings> {
                            public readonly modes: M;
                            public constructor(
                                config: StructuresViewConfig_ModeSettings,
                                public readonly mode: T
                            ) {
                                super(config);
                                this.modes = ConfigConstants.views.Structures.structuresTabModeToSectionIDs[mode] as M;
                            }
                            public get columns(): HasNullSection extends true ?
                                (typeof ConfigConstants.views.Structures.structuresTabModeToColumnIDs)[Extract<
                                    ConfigConstants.views.Structures.StructuresTabSectionModeFromStructuresTabModeAndSectionID<T, M[number]>,
                                    keyof typeof ConfigConstants.views.Structures.structuresTabModeToColumnIDs
                                >][number][]
                            :   never {
                                if ((this.modes as M[number][]).includes(null)) {
                                    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
                                    return (
                                        (
                                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData()
                                                .views?.structures?.modeSettings?.[this.mode] as any
                                        )?.columns ?? // eslint-disable-line @typescript-eslint/no-unsafe-member-access
                                        (
                                            Config.defaults.views.structures.modeSettings[this.mode] as unknown as Extract<
                                                (typeof Config)["defaults"]["views"]["structures"]["modeSettings"][T],
                                                { columns: any }
                                            >
                                        ).columns
                                    );
                                }
                                return void 0 as never;
                            }
                            public set columns(
                                value: HasNullSection extends true ?
                                    (typeof ConfigConstants.views.Structures.structuresTabModeToColumnIDs)[Extract<
                                        ConfigConstants.views.Structures.StructuresTabSectionModeFromStructuresTabModeAndSectionID<T, M[number]>,
                                        keyof typeof ConfigConstants.views.Structures.structuresTabModeToColumnIDs
                                    >][number][]
                                :   never
                            ) {
                                if ((this.modes as M[number][]).includes(null)) {
                                    this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                        views: { structures: { modeSettings: { [this.mode]: { columns: value } } } },
                                    });
                                }
                            }
                            public abstract readonly sections: HasNonNullSection extends true ?
                                DeepSubConfig<any> & {
                                    [K in NonNullable<M[number]>]: DeepSubConfig<any> & {
                                        columns: (typeof ConfigConstants.views.Structures.structuresTabModeToColumnIDs)[Extract<
                                            ConfigConstants.views.Structures.StructuresTabSectionModeFromStructuresTabModeAndSectionID<
                                                T,
                                                NonNullable<M[number]>
                                            >,
                                            keyof typeof ConfigConstants.views.Structures.structuresTabModeToColumnIDs
                                        >][number][];
                                    };
                                }
                            :   never;
                        }
                        return StructuresViewConfig_ModeSettings_SubConfig;
                    })();
                    public readonly simple = new (class StructuresViewConfig_ModeSettings_simple extends StructuresViewConfig_ModeSettings[
                        subConfigClassSymbol
                    ]<"simple"> {
                        declare public readonly sections: never;
                    })(this, "simple");
                }
                return StructuresViewConfig_ModeSettings;
            })())(this);
        })(this);
        public readonly packs = new (class PacksViewConfig extends DeepSubConfig<ViewsConfig> {
            public get mode(): ConfigConstants.views.Packs.PacksTabMode {
                return this[DeepSubConfig_configSymbol].#config.getConfigData().views?.packs?.mode ?? Config.defaults.views.packs.mode;
            }
            public set mode(value: ConfigConstants.views.Packs.PacksTabMode | undefined) {
                this[DeepSubConfig_configSymbol].#config.saveChanges({ views: { packs: { mode: value ?? Config.defaults.views.packs.mode } } });
            }
            // eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- This is necessary.
            public readonly modeSettings = new ((() => {
                const subConfigClassSymbol: unique symbol = Symbol.for("PacksViewConfig_ModeSettings_subConfig");
                class PacksViewConfig_ModeSettings
                    extends DeepSubConfig<PacksViewConfig>
                    implements Record<ConfigConstants.views.Packs.PacksTabMode, (typeof subConfigValueClasses)[number]["prototype"]>
                {
                    public static readonly __subConfigClassSymbol__: symbol = subConfigClassSymbol;
                    // eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- This is necessary.
                    public static readonly [subConfigClassSymbol] = (() => {
                        abstract class PacksViewConfig_ModeSettings_SubConfig<
                            T extends ConfigConstants.views.Packs.PacksTabMode,
                            M extends (typeof ConfigConstants.views.Packs.packsTabModeToSectionIDs)[T] =
                                (typeof ConfigConstants.views.Packs.packsTabModeToSectionIDs)[T],
                            HasNullSection extends null extends M[number] ? true : false = null extends M[number] ? true : false,
                            HasNonNullSection extends Extract<M[number], string> extends never ? false : true = Extract<M[number], string> extends never ? false
                            :   true,
                        > extends DeepSubConfig<PacksViewConfig_ModeSettings> {
                            public readonly modes: M;
                            public constructor(
                                config: PacksViewConfig_ModeSettings,
                                public readonly mode: T
                            ) {
                                super(config);
                                this.modes = ConfigConstants.views.Packs.packsTabModeToSectionIDs[mode] as M;
                            }
                            public get columns(): HasNullSection extends true ?
                                (typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs)[Extract<
                                    ConfigConstants.views.Packs.PacksTabSectionModeFromPacksTabModeAndSectionID<T, M[number]>,
                                    keyof typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs
                                >][number][]
                            :   never {
                                if ((this.modes as (M[number] | null)[]).includes(null)) {
                                    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
                                    return (
                                        (
                                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData()
                                                .views?.packs?.modeSettings?.[this.mode] as any
                                        )?.columns ?? // eslint-disable-line @typescript-eslint/no-unsafe-member-access
                                        (
                                            Config.defaults.views.packs.modeSettings[this.mode] as unknown as Extract<
                                                (typeof Config)["defaults"]["views"]["packs"]["modeSettings"][T],
                                                { columns: any }
                                            >
                                        ).columns
                                    );
                                }
                                return void 0 as never;
                            }
                            public set columns(
                                value: HasNullSection extends true ?
                                    (typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs)[Extract<
                                        ConfigConstants.views.Packs.PacksTabSectionModeFromPacksTabModeAndSectionID<T, M[number]>,
                                        keyof typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs
                                    >][number][]
                                :   never
                            ) {
                                if ((this.modes as (M[number] | null)[]).includes(null)) {
                                    this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                        views: { packs: { modeSettings: { [this.mode]: { columns: value } } } },
                                    });
                                }
                            }
                            public abstract readonly sections: HasNonNullSection extends true ?
                                DeepSubConfig<any> & {
                                    [K in NonNullable<M[number]>]: DeepSubConfig<any> & {
                                        columns: (typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs)[Extract<
                                            ConfigConstants.views.Packs.PacksTabSectionModeFromPacksTabModeAndSectionID<T, NonNullable<M[number]>>,
                                            keyof typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs
                                        >][number][];
                                    };
                                }
                            :   never;
                        }
                        return PacksViewConfig_ModeSettings_SubConfig;
                    })();
                    public readonly active = new (class PacksViewConfig_ModeSettings_active extends PacksViewConfig_ModeSettings[
                        subConfigClassSymbol
                    ]<"active"> {
                        public readonly sections = new (class PacksViewConfig_ModeSettings_active_sections
                            extends DeepSubConfig<PacksViewConfig_ModeSettings_active>
                            implements
                                Extract<
                                    {
                                        [K in (typeof ConfigConstants.views.Packs.packsTabModeToSectionIDs)["active"][number]]: DeepSubConfig<PacksViewConfig_ModeSettings_active_sections> & {
                                            columns: (typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs)[Extract<
                                                ConfigConstants.views.Packs.PacksTabSectionModeFromPacksTabModeAndSectionID<
                                                    "active",
                                                    (typeof ConfigConstants.views.Packs.packsTabModeToSectionIDs)["active"][number]
                                                >,
                                                keyof typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs
                                            >][number][];
                                        };
                                    },
                                    any
                                >
                        {
                            public readonly resourcePacks =
                                new (class PacksViewConfig_ModeSettings_active_sections_resourcePacks extends DeepSubConfig<PacksViewConfig_ModeSettings_active_sections> {
                                    public get columns(): (typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs)[Extract<
                                        ConfigConstants.views.Packs.PacksTabSectionModeFromPacksTabModeAndSectionID<"active", "resourcePacks">,
                                        keyof typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs
                                    >][number][] {
                                        return (
                                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][
                                                DeepSubConfig_configSymbol
                                            ][DeepSubConfig_configSymbol].#config.getConfigData().views?.packs?.modeSettings?.active?.sections?.resourcePacks
                                                ?.columns ?? Config.defaults.views.packs.modeSettings.active.sections.resourcePacks.columns
                                        );
                                    }
                                    public set columns(
                                        value:
                                            | (typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs)[Extract<
                                                  ConfigConstants.views.Packs.PacksTabSectionModeFromPacksTabModeAndSectionID<"active", "resourcePacks">,
                                                  keyof typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs
                                              >][number][]
                                            | undefined
                                    ) {
                                        this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][
                                            DeepSubConfig_configSymbol
                                        ].#config.saveChanges({
                                            views: {
                                                packs: {
                                                    modeSettings: {
                                                        active: {
                                                            sections: {
                                                                resourcePacks: { columns: value },
                                                            },
                                                        },
                                                    },
                                                },
                                            },
                                        });
                                    }
                                })(this);
                            public readonly behaviorPacks =
                                new (class PacksViewConfig_ModeSettings_active_sections_client extends DeepSubConfig<PacksViewConfig_ModeSettings_active_sections> {
                                    public get columns(): (typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs)[Extract<
                                        ConfigConstants.views.Packs.PacksTabSectionModeFromPacksTabModeAndSectionID<"active", "behaviorPacks">,
                                        keyof typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs
                                    >][number][] {
                                        return (
                                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][
                                                DeepSubConfig_configSymbol
                                            ][DeepSubConfig_configSymbol].#config.getConfigData().views?.packs?.modeSettings?.active?.sections?.behaviorPacks
                                                ?.columns ?? Config.defaults.views.packs.modeSettings.active.sections.behaviorPacks.columns
                                        );
                                    }
                                    public set columns(
                                        value:
                                            | (typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs)[Extract<
                                                  ConfigConstants.views.Packs.PacksTabSectionModeFromPacksTabModeAndSectionID<"active", "behaviorPacks">,
                                                  keyof typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs
                                              >][number][]
                                            | undefined
                                    ) {
                                        this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][
                                            DeepSubConfig_configSymbol
                                        ].#config.saveChanges({
                                            views: {
                                                packs: {
                                                    modeSettings: {
                                                        active: {
                                                            sections: {
                                                                behaviorPacks: { columns: value },
                                                            },
                                                        },
                                                    },
                                                },
                                            },
                                        });
                                    }
                                })(this);
                        })(this);
                    })(this, "active");
                    public readonly inactive = new (class PacksViewConfig_ModeSettings_inactive extends PacksViewConfig_ModeSettings[
                        subConfigClassSymbol
                    ]<"inactive"> {
                        public readonly sections = new (class PacksViewConfig_ModeSettings_inactive_sections
                            extends DeepSubConfig<PacksViewConfig_ModeSettings_inactive>
                            implements
                                Extract<
                                    {
                                        [K in (typeof ConfigConstants.views.Packs.packsTabModeToSectionIDs)["inactive"][number]]: DeepSubConfig<PacksViewConfig_ModeSettings_inactive_sections> & {
                                            columns: (typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs)[Extract<
                                                ConfigConstants.views.Packs.PacksTabSectionModeFromPacksTabModeAndSectionID<
                                                    "inactive",
                                                    (typeof ConfigConstants.views.Packs.packsTabModeToSectionIDs)["inactive"][number]
                                                >,
                                                keyof typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs
                                            >][number][];
                                        };
                                    },
                                    any
                                >
                        {
                            public readonly resourcePacks =
                                new (class PacksViewConfig_ModeSettings_inactive_sections_resourcePacks extends DeepSubConfig<PacksViewConfig_ModeSettings_inactive_sections> {
                                    public get columns(): (typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs)[Extract<
                                        ConfigConstants.views.Packs.PacksTabSectionModeFromPacksTabModeAndSectionID<"inactive", "resourcePacks">,
                                        keyof typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs
                                    >][number][] {
                                        return (
                                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][
                                                DeepSubConfig_configSymbol
                                            ][DeepSubConfig_configSymbol].#config.getConfigData().views?.packs?.modeSettings?.inactive?.sections?.resourcePacks
                                                ?.columns ?? Config.defaults.views.packs.modeSettings.inactive.sections.resourcePacks.columns
                                        );
                                    }
                                    public set columns(
                                        value:
                                            | (typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs)[Extract<
                                                  ConfigConstants.views.Packs.PacksTabSectionModeFromPacksTabModeAndSectionID<"inactive", "resourcePacks">,
                                                  keyof typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs
                                              >][number][]
                                            | undefined
                                    ) {
                                        this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][
                                            DeepSubConfig_configSymbol
                                        ].#config.saveChanges({
                                            views: {
                                                packs: {
                                                    modeSettings: {
                                                        inactive: {
                                                            sections: {
                                                                resourcePacks: { columns: value },
                                                            },
                                                        },
                                                    },
                                                },
                                            },
                                        });
                                    }
                                })(this);
                            public readonly behaviorPacks =
                                new (class PacksViewConfig_ModeSettings_inactive_sections_client extends DeepSubConfig<PacksViewConfig_ModeSettings_inactive_sections> {
                                    public get columns(): (typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs)[Extract<
                                        ConfigConstants.views.Packs.PacksTabSectionModeFromPacksTabModeAndSectionID<"inactive", "behaviorPacks">,
                                        keyof typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs
                                    >][number][] {
                                        return (
                                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][
                                                DeepSubConfig_configSymbol
                                            ][DeepSubConfig_configSymbol].#config.getConfigData().views?.packs?.modeSettings?.inactive?.sections?.behaviorPacks
                                                ?.columns ?? Config.defaults.views.packs.modeSettings.inactive.sections.behaviorPacks.columns
                                        );
                                    }
                                    public set columns(
                                        value:
                                            | (typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs)[Extract<
                                                  ConfigConstants.views.Packs.PacksTabSectionModeFromPacksTabModeAndSectionID<"inactive", "behaviorPacks">,
                                                  keyof typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs
                                              >][number][]
                                            | undefined
                                    ) {
                                        this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][
                                            DeepSubConfig_configSymbol
                                        ].#config.saveChanges({
                                            views: {
                                                packs: {
                                                    modeSettings: {
                                                        inactive: {
                                                            sections: {
                                                                behaviorPacks: { columns: value },
                                                            },
                                                        },
                                                    },
                                                },
                                            },
                                        });
                                    }
                                })(this);
                        })(this);
                    })(this, "inactive");
                }
                return PacksViewConfig_ModeSettings;
            })())(this);
        })(this);
        public readonly world = new (class WorldViewConfig extends DeepSubConfig<ViewsConfig> {
            public get mode(): ConfigConstants.views.World.WorldTabMode {
                return this[DeepSubConfig_configSymbol].#config.getConfigData().views?.world?.mode ?? Config.defaults.views.world.mode;
            }
            public set mode(value: ConfigConstants.views.World.WorldTabMode | undefined) {
                this[DeepSubConfig_configSymbol].#config.saveChanges({ views: { world: { mode: value ?? Config.defaults.views.world.mode } } });
            }
            // eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- This is necessary.
            public readonly modeSettings = new ((() => {
                const subConfigClassSymbol: unique symbol = Symbol.for("WorldViewConfig_ModeSettings_subConfig");
                class WorldViewConfig_ModeSettings
                    extends DeepSubConfig<WorldViewConfig>
                    implements Record<ConfigConstants.views.World.WorldTabMode, (typeof subConfigValueClasses)[number]["prototype"]>
                {
                    public static readonly __subConfigClassSymbol__: symbol = subConfigClassSymbol;
                    // eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- This is necessary.
                    public static readonly [subConfigClassSymbol] = (() => {
                        abstract class WorldViewConfig_ModeSettings_SubConfig<
                            T extends ConfigConstants.views.World.WorldTabMode,
                        > extends DeepSubConfig<WorldViewConfig_ModeSettings> {
                            public constructor(
                                config: WorldViewConfig_ModeSettings,
                                public readonly mode: T
                            ) {
                                super(config);
                            }
                        }
                        return WorldViewConfig_ModeSettings_SubConfig;
                    })();
                    public readonly "3D" = new (class WorldViewConfig_ModeSettings_3D extends WorldViewConfig_ModeSettings[subConfigClassSymbol]<"3D"> {})(
                        this,
                        "3D"
                    );
                    public readonly "2D" = new (class WorldViewConfig_ModeSettings_2D extends WorldViewConfig_ModeSettings[subConfigClassSymbol]<"2D"> {
                        /**
                         * Whether to parallelize the image bitmap creation.
                         *
                         * If set to false, it will create the image bitmaps sequentially.
                         *
                         * If set to true, it will create all the image bitmaps simultaneously.
                         * This will be a lot faster, but will use more system resources and may cause short UI freezes at smaller zoom levels depending on the {@link maxParallelImageBitmapCreations}.
                         *
                         * @deprecated This setting only applies to the old 2D world renderer, the current one does not use image bitmaps.
                         *
                         * @default true
                         */
                        public get parallelizeImageBitmapCreation(): boolean {
                            return (
                                this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData().views?.world
                                    ?.modeSettings?.["2D"]?.parallelizeImageBitmapCreation ??
                                Config.defaults.views.world.modeSettings["2D"].parallelizeImageBitmapCreation
                            );
                        }
                        public set parallelizeImageBitmapCreation(value: boolean | undefined) {
                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                views: {
                                    world: {
                                        modeSettings: {
                                            "2D": {
                                                parallelizeImageBitmapCreation:
                                                    value ?? Config.defaults.views.world.modeSettings["2D"].parallelizeImageBitmapCreation,
                                            },
                                        },
                                    },
                                },
                            });
                        }
                        /**
                         * The maximum number of image bitmaps to create simultaneously.
                         *
                         * Higher numbers speed up loading but cause more lag.
                         *
                         * @deprecated This setting only applies to the old 2D world renderer, the current one does not use image bitmaps.
                         *
                         * @default 128
                         */
                        public get maxParallelImageBitmapCreations(): number {
                            return (
                                this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData().views?.world
                                    ?.modeSettings?.["2D"]?.maxParallelImageBitmapCreations ??
                                Config.defaults.views.world.modeSettings["2D"].maxParallelImageBitmapCreations
                            );
                        }
                        public set maxParallelImageBitmapCreations(value: number | undefined) {
                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                views: {
                                    world: {
                                        modeSettings: {
                                            "2D": {
                                                maxParallelImageBitmapCreations:
                                                    value ?? Config.defaults.views.world.modeSettings["2D"].maxParallelImageBitmapCreations,
                                            },
                                        },
                                    },
                                },
                            });
                        }
                        /**
                         * Whether to parallelize the chunk loading.
                         *
                         * If set to false, it will load the chunks sequentially.
                         *
                         * If set to true, it will load all the chunks simultaneously. This will be a lot faster, but will use more system resources and may cause short UI freezes at
                         * smaller zoom levels depending on the {@link maxParallelLoadingChunks}.
                         *
                         * @default true
                         */
                        public get parallelizeChunkLoading(): boolean {
                            return (
                                this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData().views?.world
                                    ?.modeSettings?.["2D"]?.parallelizeChunkLoading ?? Config.defaults.views.world.modeSettings["2D"].parallelizeChunkLoading
                            );
                        }
                        public set parallelizeChunkLoading(value: boolean | undefined) {
                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                views: {
                                    world: {
                                        modeSettings: {
                                            "2D": {
                                                parallelizeChunkLoading: value ?? Config.defaults.views.world.modeSettings["2D"].parallelizeChunkLoading,
                                            },
                                        },
                                    },
                                },
                            });
                        }
                        /**
                         * The maximum number of chunks to load simultaneously.
                         *
                         * Higher numbers speed up loading but cause more lag.
                         *
                         * 2048 lags a bit while loading the chunks, but it loads them incredibly fast and after they are loaded it stops lagging.
                         *
                         * @default 32
                         */
                        public get maxParallelLoadingChunks(): number {
                            return (
                                this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData().views?.world
                                    ?.modeSettings?.["2D"]?.maxParallelLoadingChunks ?? Config.defaults.views.world.modeSettings["2D"].maxParallelLoadingChunks
                            );
                        }
                        public set maxParallelLoadingChunks(value: number | undefined) {
                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                views: {
                                    world: {
                                        modeSettings: {
                                            "2D": {
                                                maxParallelLoadingChunks: value ?? Config.defaults.views.world.modeSettings["2D"].maxParallelLoadingChunks,
                                            },
                                        },
                                    },
                                },
                            });
                        }
                        /**
                         * The maximum number of chunks to delete simultaneously for the Delete Chunks in Range feature.
                         *
                         * Higher numbers speed up deletion but cause more lag.
                         *
                         * @default 2
                         */
                        public get maxParallelChunkDeletions(): number {
                            return (
                                this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData().views?.world
                                    ?.modeSettings?.["2D"]?.maxParallelChunkDeletions ??
                                Config.defaults.views.world.modeSettings["2D"].maxParallelChunkDeletions
                            );
                        }
                        public set maxParallelChunkDeletions(value: number | undefined) {
                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                views: {
                                    world: {
                                        modeSettings: {
                                            "2D": {
                                                maxParallelChunkDeletions: value ?? Config.defaults.views.world.modeSettings["2D"].maxParallelChunkDeletions,
                                            },
                                        },
                                    },
                                },
                            });
                        }
                        /**
                         * If enabled, will cache a compiled a set of the biome data keys from the {@link TabManagerTab.cachedDBKeys} object mapped to hex strings,
                         * and it will check that for the biome data's DB keys instead of attempting to read them from the LevelDB.
                         *
                         * Disabling this may slightly decrease memory usage but not by very much, and this will drastically slow down chunk loading and result in way more reads from the LevelDB.
                         *
                         * @default true
                         */
                        public get checkCachedDBKeysForBiomeDataKeysIfAvailable(): boolean {
                            return (
                                this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData().views?.world
                                    ?.modeSettings?.["2D"]?.checkCachedDBKeysForBiomeDataKeysIfAvailable ??
                                Config.defaults.views.world.modeSettings["2D"].checkCachedDBKeysForBiomeDataKeysIfAvailable
                            );
                        }
                        public set checkCachedDBKeysForBiomeDataKeysIfAvailable(value: boolean | undefined) {
                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                views: {
                                    world: {
                                        modeSettings: {
                                            "2D": {
                                                checkCachedDBKeysForBiomeDataKeysIfAvailable:
                                                    value ?? Config.defaults.views.world.modeSettings["2D"].checkCachedDBKeysForBiomeDataKeysIfAvailable,
                                            },
                                        },
                                    },
                                },
                            });
                        }
                        /**
                         * Whether to use the Data3D heightmap to find the position of the surface biome.
                         *
                         * If `false`, it will get the surface biome from the highest point on the highest subchunk with biome data.
                         *
                         * @experimental
                         *
                         * @default false
                         */
                        public get useData3DHeightmapForSurfaceBiomePosition(): boolean {
                            return (
                                this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData().views?.world
                                    ?.modeSettings?.["2D"]?.useData3DHeightmapForSurfaceBiomePosition ??
                                Config.defaults.views.world.modeSettings["2D"].useData3DHeightmapForSurfaceBiomePosition
                            );
                        }
                        public set useData3DHeightmapForSurfaceBiomePosition(value: boolean | undefined) {
                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                views: {
                                    world: {
                                        modeSettings: {
                                            "2D": {
                                                useData3DHeightmapForSurfaceBiomePosition:
                                                    value ?? Config.defaults.views.world.modeSettings["2D"].useData3DHeightmapForSurfaceBiomePosition,
                                            },
                                        },
                                    },
                                },
                            });
                        }
                        /**
                         * Whether to use the grass tint color contained within old chunk formats like Data2DLegacy and LegacyTerrain instead of the biome color.
                         *
                         * @default false
                         */
                        public get useGrassTintColorInsteadOfBiomeColorForOldChunkFormats(): boolean {
                            return (
                                this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData().views?.world
                                    ?.modeSettings?.["2D"]?.useGrassTintColorInsteadOfBiomeColorForOldChunkFormats ??
                                Config.defaults.views.world.modeSettings["2D"].useGrassTintColorInsteadOfBiomeColorForOldChunkFormats
                            );
                        }
                        public set useGrassTintColorInsteadOfBiomeColorForOldChunkFormats(value: boolean | undefined) {
                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                views: {
                                    world: {
                                        modeSettings: {
                                            "2D": {
                                                useGrassTintColorInsteadOfBiomeColorForOldChunkFormats:
                                                    value ??
                                                    Config.defaults.views.world.modeSettings["2D"].useGrassTintColorInsteadOfBiomeColorForOldChunkFormats,
                                            },
                                        },
                                    },
                                },
                            });
                        }
                        /**
                         * The default map scale for the world view in 2D mode.
                         *
                         * The scale is how many pixels on the screen each chunk takes up.
                         *
                         * Both smaller and larger scales can increase lag,
                         * smaller scales increase lag due to an increased number of chunks that need to be rendered,
                         * larger scales increase lag due to an increased amount of manual scaling that will need to be done to the chunk's color data.
                         *
                         * @default 48
                         */
                        public get defaultMapScale(): number {
                            return (
                                this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData().views?.world
                                    ?.modeSettings?.["2D"]?.defaultMapScale ?? Config.defaults.views.world.modeSettings["2D"].defaultMapScale
                            );
                        }
                        public set defaultMapScale(value: number | undefined) {
                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                views: {
                                    world: {
                                        modeSettings: {
                                            "2D": {
                                                defaultMapScale: value ?? Config.defaults.views.world.modeSettings["2D"].defaultMapScale,
                                            },
                                        },
                                    },
                                },
                            });
                        }
                        /**
                         * The minimum map scale for the world view in 2D mode.
                         *
                         * The scale is how many pixels on the screen each chunk takes up.
                         *
                         * This is the limit of how far you can zoom out.
                         *
                         * 1 is absurdly laggy, 3 is a little laggy, 4 isn't *too* bad, 8 is fine.
                         *
                         * @default 8
                         */
                        public get minMapScale(): number {
                            return (
                                this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData().views?.world
                                    ?.modeSettings?.["2D"]?.minMapScale ?? Config.defaults.views.world.modeSettings["2D"].minMapScale
                            );
                        }
                        public set minMapScale(value: number | undefined) {
                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                views: {
                                    world: {
                                        modeSettings: {
                                            "2D": {
                                                minMapScale: value ?? Config.defaults.views.world.modeSettings["2D"].minMapScale,
                                            },
                                        },
                                    },
                                },
                            });
                        }
                        /**
                         * The maximum map scale for the world view in 2D mode.
                         *
                         * The scale is how many pixels on the screen each chunk takes up.
                         *
                         * This is the limit of how far you can zoom in.
                         *
                         * @default 768
                         */
                        public get maxMapScale(): number {
                            return (
                                this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData().views?.world
                                    ?.modeSettings?.["2D"]?.maxMapScale ?? Config.defaults.views.world.modeSettings["2D"].maxMapScale
                            );
                        }
                        public set maxMapScale(value: number | undefined) {
                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                views: {
                                    world: {
                                        modeSettings: {
                                            "2D": {
                                                maxMapScale: value ?? Config.defaults.views.world.modeSettings["2D"].maxMapScale,
                                            },
                                        },
                                    },
                                },
                            });
                        }
                        /**
                         * Whether to modify the coordinates based on the nether scale when switching to/from the nether dimension.
                         *
                         * @todo Not implemented yet.
                         *
                         * @default false
                         */
                        public get applyNetherScaleToCoordinatesWhenSwitchingToOrFromNether(): boolean {
                            return (
                                this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData().views?.world
                                    ?.modeSettings?.["2D"]?.applyNetherScaleToCoordinatesWhenSwitchingToOrFromNether ??
                                Config.defaults.views.world.modeSettings["2D"].applyNetherScaleToCoordinatesWhenSwitchingToOrFromNether
                            );
                        }
                        public set applyNetherScaleToCoordinatesWhenSwitchingToOrFromNether(value: boolean | undefined) {
                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                views: {
                                    world: {
                                        modeSettings: {
                                            "2D": {
                                                applyNetherScaleToCoordinatesWhenSwitchingToOrFromNether:
                                                    value ??
                                                    Config.defaults.views.world.modeSettings["2D"].applyNetherScaleToCoordinatesWhenSwitchingToOrFromNether,
                                            },
                                        },
                                    },
                                },
                            });
                        }
                        /**
                         * How long the animation for sliding the map to a specific position takes in milliseconds.
                         *
                         * @default 500
                         */
                        public get mapGoToPositionAnimationDuration(): number {
                            return (
                                this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData().views?.world
                                    ?.modeSettings?.["2D"]?.mapGoToPositionAnimationDuration ??
                                Config.defaults.views.world.modeSettings["2D"].mapGoToPositionAnimationDuration
                            );
                        }
                        public set mapGoToPositionAnimationDuration(value: number | undefined) {
                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                views: {
                                    world: {
                                        modeSettings: {
                                            "2D": {
                                                mapGoToPositionAnimationDuration:
                                                    value ?? Config.defaults.views.world.modeSettings["2D"].mapGoToPositionAnimationDuration,
                                            },
                                        },
                                    },
                                },
                            });
                        }
                        /**
                         * The height map mode for the 2D world map.
                         *
                         * `"difference"` mode shades blocks based on a calculated slope value between two blocks in the height map based on their height difference.
                         *
                         * `"normalized"` mode shades blocks based on their absolute y-level in the height map.
                         *
                         * @default "difference"
                         */
                        public get heightMapMode(): "normalized" | "difference" {
                            return (
                                this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData().views?.world
                                    ?.modeSettings?.["2D"]?.heightMapMode ?? Config.defaults.views.world.modeSettings["2D"].heightMapMode
                            );
                        }
                        public set heightMapMode(value: "normalized" | "difference" | undefined) {
                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                views: {
                                    world: {
                                        modeSettings: {
                                            "2D": {
                                                heightMapMode: value ?? Config.defaults.views.world.modeSettings["2D"].heightMapMode,
                                            },
                                        },
                                    },
                                },
                            });
                        }
                        /**
                         * A multiplier applied to the calculated slope value between two blocks in the height map.
                         *
                         * This affects how much a certain height difference will affect the shading.
                         *
                         * This only applies when {@link heightMapMode} is `"difference"`.
                         *
                         * @default 0.1
                         */
                        public get heightMapDifferenceModeStrength(): number {
                            return (
                                this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData().views?.world
                                    ?.modeSettings?.["2D"]?.heightMapDifferenceModeStrength ??
                                Config.defaults.views.world.modeSettings["2D"].heightMapDifferenceModeStrength
                            );
                        }
                        public set heightMapDifferenceModeStrength(value: number | undefined) {
                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                views: {
                                    world: {
                                        modeSettings: {
                                            "2D": {
                                                heightMapDifferenceModeStrength:
                                                    value ?? Config.defaults.views.world.modeSettings["2D"].heightMapDifferenceModeStrength,
                                            },
                                        },
                                    },
                                },
                            });
                        }
                        /**
                         * The minimum tint applied to blocks in the height map.
                         *
                         * This only applies when {@link heightMapMode} is `"difference"`.
                         *
                         * @default 0.2
                         */
                        public get heightMapDifferenceModeMinTint(): number {
                            return (
                                this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData().views?.world
                                    ?.modeSettings?.["2D"]?.heightMapDifferenceModeMinTint ??
                                Config.defaults.views.world.modeSettings["2D"].heightMapDifferenceModeMinTint
                            );
                        }
                        public set heightMapDifferenceModeMinTint(value: number | undefined) {
                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                views: {
                                    world: {
                                        modeSettings: {
                                            "2D": {
                                                heightMapDifferenceModeMinTint:
                                                    value ?? Config.defaults.views.world.modeSettings["2D"].heightMapDifferenceModeMinTint,
                                            },
                                        },
                                    },
                                },
                            });
                        }
                        /**
                         * The maximum tint applied to blocks in the height map.
                         *
                         * This only applies when {@link heightMapMode} is `"difference"`.
                         *
                         * @default 1.8
                         */
                        public get heightMapDifferenceModeMaxTint(): number {
                            return (
                                this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData().views?.world
                                    ?.modeSettings?.["2D"]?.heightMapDifferenceModeMaxTint ??
                                Config.defaults.views.world.modeSettings["2D"].heightMapDifferenceModeMaxTint
                            );
                        }
                        public set heightMapDifferenceModeMaxTint(value: number | undefined) {
                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                views: {
                                    world: {
                                        modeSettings: {
                                            "2D": {
                                                heightMapDifferenceModeMaxTint:
                                                    value ?? Config.defaults.views.world.modeSettings["2D"].heightMapDifferenceModeMaxTint,
                                            },
                                        },
                                    },
                                },
                            });
                        }
                        /**
                         * Whether to show a warning prompt before deleting a chunk.
                         *
                         * @default false
                         */
                        public get showChunkDeletionWarnings(): boolean {
                            return (
                                this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData().views?.world
                                    ?.modeSettings?.["2D"]?.showChunkDeletionWarnings ??
                                Config.defaults.views.world.modeSettings["2D"].showChunkDeletionWarnings
                            );
                        }
                        public set showChunkDeletionWarnings(value: boolean | undefined) {
                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                views: {
                                    world: {
                                        modeSettings: {
                                            "2D": {
                                                showChunkDeletionWarnings: value ?? Config.defaults.views.world.modeSettings["2D"].showChunkDeletionWarnings,
                                            },
                                        },
                                    },
                                },
                            });
                        }
                        /**
                         * Whether to show a the heightmap by default.
                         *
                         * @default true
                         */
                        public get showHeightmapDefault(): boolean {
                            return (
                                this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData().views?.world
                                    ?.modeSettings?.["2D"]?.showHeightmapDefault ?? Config.defaults.views.world.modeSettings["2D"].showHeightmapDefault
                            );
                        }
                        public set showHeightmapDefault(value: boolean | undefined) {
                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                views: {
                                    world: {
                                        modeSettings: {
                                            "2D": {
                                                showHeightmapDefault: value ?? Config.defaults.views.world.modeSettings["2D"].showHeightmapDefault,
                                            },
                                        },
                                    },
                                },
                            });
                        }
                        /**
                         * Whether to show a the grid lines by default.
                         *
                         * If the value is a number, then grid lines by default will be shown when the zoom level is at least this value.
                         *
                         * @default true
                         */
                        public get showGridDefault(): boolean | number {
                            return (
                                this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData().views?.world
                                    ?.modeSettings?.["2D"]?.showGridDefault ?? Config.defaults.views.world.modeSettings["2D"].showGridDefault
                            );
                        }
                        public set showGridDefault(value: boolean | number | undefined) {
                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                views: {
                                    world: {
                                        modeSettings: {
                                            "2D": {
                                                showGridDefault: value ?? Config.defaults.views.world.modeSettings["2D"].showGridDefault,
                                            },
                                        },
                                    },
                                },
                            });
                        }
                    })(this, "2D");
                    public readonly block = new (class WorldViewConfig_ModeSettings_block extends WorldViewConfig_ModeSettings[
                        subConfigClassSymbol
                    ]<"block"> {})(this, "block");
                    public readonly search = new (class WorldViewConfig_ModeSettings_search extends WorldViewConfig_ModeSettings[
                        subConfigClassSymbol
                    ]<"search"> {})(this, "search");
                }
                return WorldViewConfig_ModeSettings;
            })())(this);
        })(this);
        public readonly viewFiles = new (class ViewFilesViewConfig extends DeepSubConfig<ViewsConfig> {
            public get mode(): ConfigConstants.views.ViewFiles.ViewFilesTabMode {
                return this[DeepSubConfig_configSymbol].#config.getConfigData().views?.viewFiles?.mode ?? Config.defaults.views.viewFiles.mode;
            }
            public set mode(value: ConfigConstants.views.ViewFiles.ViewFilesTabMode | undefined) {
                this[DeepSubConfig_configSymbol].#config.saveChanges({ views: { viewFiles: { mode: value ?? Config.defaults.views.viewFiles.mode } } });
            }
            // eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- This is necessary.
            public readonly modeSettings = new ((() => {
                const subConfigClassSymbol: unique symbol = Symbol.for("ViewFilesViewConfig_ModeSettings_subConfig");
                class ViewFilesViewConfig_ModeSettings
                    extends DeepSubConfig<ViewFilesViewConfig>
                    implements Record<ConfigConstants.views.ViewFiles.ViewFilesTabMode, (typeof subConfigValueClasses)[number]["prototype"]>
                {
                    public static readonly __subConfigClassSymbol__: symbol = subConfigClassSymbol;
                    // eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- This is necessary.
                    public static readonly [subConfigClassSymbol] = (() => {
                        abstract class ViewFilesViewConfig_ModeSettings_SubConfig<
                            T extends ConfigConstants.views.ViewFiles.ViewFilesTabMode,
                            M extends (typeof ConfigConstants.views.ViewFiles.viewFilesTabModeToSectionIDs)[T] =
                                (typeof ConfigConstants.views.ViewFiles.viewFilesTabModeToSectionIDs)[T],
                            HasNullSection extends null extends M[number] ? true : false = null extends M[number] ? true : false,
                            HasNonNullSection extends Extract<M[number], string> extends never ? false : true = Extract<M[number], string> extends never ? false
                            :   true,
                        > extends DeepSubConfig<ViewFilesViewConfig_ModeSettings> {
                            public readonly modes: M;
                            public constructor(
                                config: ViewFilesViewConfig_ModeSettings,
                                public readonly mode: T
                            ) {
                                super(config);
                                this.modes = ConfigConstants.views.ViewFiles.viewFilesTabModeToSectionIDs[mode] as M;
                            }
                            public get columns(): HasNullSection extends true ?
                                (typeof ConfigConstants.views.ViewFiles.viewFilesTabModeToColumnIDs)[Extract<
                                    ConfigConstants.views.ViewFiles.ViewFilesTabSectionModeFromViewFilesTabModeAndSectionID<T, M[number]>,
                                    keyof typeof ConfigConstants.views.ViewFiles.viewFilesTabModeToColumnIDs
                                >][number][]
                            :   never {
                                if ((this.modes as M[number][]).includes(null)) {
                                    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
                                    return (
                                        (
                                            this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.getConfigData()
                                                .views?.viewFiles?.modeSettings?.[this.mode] as any
                                        )?.columns ?? // eslint-disable-line @typescript-eslint/no-unsafe-member-access
                                        (
                                            Config.defaults.views.viewFiles.modeSettings[this.mode] as unknown as Extract<
                                                (typeof Config)["defaults"]["views"]["viewFiles"]["modeSettings"][T],
                                                { columns: any }
                                            >
                                        ).columns
                                    );
                                }
                                return void 0 as never;
                            }
                            public set columns(
                                value: HasNullSection extends true ?
                                    (typeof ConfigConstants.views.ViewFiles.viewFilesTabModeToColumnIDs)[Extract<
                                        ConfigConstants.views.ViewFiles.ViewFilesTabSectionModeFromViewFilesTabModeAndSectionID<T, M[number]>,
                                        keyof typeof ConfigConstants.views.ViewFiles.viewFilesTabModeToColumnIDs
                                    >][number][]
                                :   never
                            ) {
                                if ((this.modes as M[number][]).includes(null)) {
                                    this[DeepSubConfig_configSymbol][DeepSubConfig_configSymbol][DeepSubConfig_configSymbol].#config.saveChanges({
                                        views: { viewFiles: { modeSettings: { [this.mode]: { columns: value } } } },
                                    });
                                }
                            }
                            public abstract readonly sections: HasNonNullSection extends true ?
                                DeepSubConfig<any> & {
                                    [K in NonNullable<M[number]>]: DeepSubConfig<any> & {
                                        columns: (typeof ConfigConstants.views.ViewFiles.viewFilesTabModeToColumnIDs)[Extract<
                                            ConfigConstants.views.ViewFiles.ViewFilesTabSectionModeFromViewFilesTabModeAndSectionID<T, NonNullable<M[number]>>,
                                            keyof typeof ConfigConstants.views.ViewFiles.viewFilesTabModeToColumnIDs
                                        >][number][];
                                    };
                                }
                            :   never;
                        }
                        return ViewFilesViewConfig_ModeSettings_SubConfig;
                    })();
                    public readonly leveldb = new (class ViewFilesViewConfig_ModeSettings_leveldb extends ViewFilesViewConfig_ModeSettings[
                        subConfigClassSymbol
                    ]<"leveldb"> {
                        declare public readonly sections: never;
                    })(this, "leveldb");
                    public readonly files = new (class ViewFilesViewConfig_ModeSettings_files extends ViewFilesViewConfig_ModeSettings[
                        subConfigClassSymbol
                    ]<"files"> {
                        declare public readonly sections: never;
                    })(this, "files");
                }
                return ViewFilesViewConfig_ModeSettings;
            })())(this);
        })(this);
    }
    const DeepSubConfig_configSymbol: unique symbol = Symbol.for("DeepSubConfig_sourceConfig");
    class DeepSubConfig<T extends Config | (typeof subConfigValueClasses)[number]["prototype"] = Config> {
        /**
         * The config that this deep sub-config belongs to.
         *
         * @readonly
         */
        public readonly [DeepSubConfig_configSymbol]: T;
        /**
         * Creates a new deep sub-config.
         *
         * @param config The config that this deep sub-config belongs to.
         */
        public constructor(config: T) {
            this[DeepSubConfig_configSymbol] = config;
        }
    }
    const subConfigValueClasses = [VolumeConfig, ViewsConfig, DeepSubConfig] as const;
    void subConfigValueClasses; // TEMP

    export namespace ConfigConstants {
        /**
         * The default values for the config file.
         */
        export const defaults = Config.defaults;
        export type DialogId = "allow_automatic_updates";
        export type IntegrationId = keyof typeof import("../../app/integrations/index.ts").integrations;
        export const AutoApplySupportedIntegrationIds = ["WorldEdit_Bedrock"] as const satisfies IntegrationId[];
        export type AutoApplySupportedIntegrationId = (typeof AutoApplySupportedIntegrationIds)[number];
        export const debugOverlayModeList = ["none", "top", "basic", "config", "config_views", "tab"] as const;
        export const debugOverlayModes = {
            none: "Off",
            top: "Top",
            basic: "Basic",
            config: "Config",
            config_views: "Config (Views)",
            tab: "Tab",
        } as const satisfies { [key in (typeof config)["debugHUD"]]: string };
        export const panoramaList = [
            "off",
            "beta",
            "buzzy-bees",
            "chase-the-skies",
            "creeking",
            "education-demo",
            "preview",
            "spring-to-life",
            "trails-and-tales",
            "tricky-trials",
            "wild-update",
            "windows-10-edition-beta",
        ] as const;
        export const panoramaDisplayMapping = {
            off: "Off",
            beta: "Beta",
            "buzzy-bees": "Buzzy Bees",
            "chase-the-skies": "Chase the Skies",
            creeking: "Creeking",
            "education-demo": "Education Demo",
            preview: "Preview",
            "spring-to-life": "Spring to Life",
            "trails-and-tales": "Trails and Tales",
            "tricky-trials": "Tricky Trials",
            "wild-update": "Wild Update",
            "windows-10-edition-beta": "Windows 10 Edition Beta",
        };
        export type NodeEditorValueOutOfBoundsAction = "discard_bits_auto" | "discard_bits_signed" | "clamp" | "error" | "ignore_with_warn" | "ignore";
        export namespace views {
            export namespace Players {
                export const columnIDToDisplayName = {
                    ClientId: "Client ID",
                    DBKey: "DB Key",
                    GameMode: "Game Mode",
                    Level: "Level",
                    Location: "Location",
                    LocationCompact: { optionLabel: "Location (Compact)", headerLabel: "Location" },
                    Permissions: "Permissions",
                    MsaId: "Msa ID",
                    Name: "Name",
                    SelfSignedId: "Self-Signed ID",
                    ServerId: "Server ID",
                    UUID: "UUID",
                    raw_permissionsLevel: { optionLabel: "Permissions Level (Raw)", headerLabel: "Permissions Level" },
                    raw_playerPermissionsLevel: { optionLabel: "Player Permissions Level (Raw)", headerLabel: "Player Permissions Level" },
                    Rotation: "Rotation",
                    Spawn: "Spawn",
                    SpawnCompact: { optionLabel: "Spawn (Compact)", headerLabel: "Spawn" },
                } as const satisfies { [key in PlayersTabModeToColumnType[PlayersTabSectionMode]]: string | { optionLabel: string; headerLabel: string } };

                export const playersTabModeToSectionIDs = {
                    simple: [null],
                    raw: ["client", "server"],
                } as const satisfies { [key in PlayersTabMode]: (string | null)[] };

                export const playersTabModeSectionHeaderNames = {
                    simple: [null],
                    raw: ["Client", "Server"],
                } as const satisfies { [key in PlayersTabMode]: (string | null)[] };

                export const playersTabModeToColumnIDs = {
                    simple: ["DBKey", "Name", "UUID", "Permissions"],
                    raw_client: ["DBKey", "Name", "MsaId", "SelfSignedId", "ServerId"],
                    raw_server: [
                        "DBKey",
                        "ClientId",
                        "Name",
                        "UUID",
                        "Permissions",
                        "Location",
                        "LocationCompact",
                        "Rotation",
                        "Spawn",
                        "SpawnCompact",
                        "GameMode",
                        "Level",
                        "raw_playerPermissionsLevel",
                        "raw_permissionsLevel",
                    ],
                } as const;

                export type PlayersTabMode = "simple" | "raw";

                /**
                 * The search mode for raw tab mode.
                 *
                 * - `grouped`: Grouped search mode, not yet implemented.
                 * - `client`: Client search mode, searches the client keys.
                 * - `server`: Server search mode, searches the server keys.
                 */
                export type RawTabMode_SearchMode = "grouped" | "client" | "server";

                export type PlayersTabSectionModeFromPlayersTabModeAndSectionID<
                    M extends PlayersTabMode,
                    S extends (typeof playersTabModeToSectionIDs)[M][number],
                > = Extract<
                    S extends null ? M
                    : null extends S ? M | `${M}_${NonNullable<S>}`
                    : `${M}_${NonNullable<S>}`,
                    keyof typeof ConfigConstants.views.Players.playersTabModeToColumnIDs
                >;

                export type PlayersTabSectionMode =
                    | {
                          [key in PlayersTabMode]: null extends (typeof playersTabModeToSectionIDs)[key][number] ? key : never;
                      }[PlayersTabMode]
                    | {
                          [key in PlayersTabMode]: Exclude<(typeof playersTabModeToSectionIDs)[key][number], null> extends string ?
                              `${key}_${Exclude<(typeof playersTabModeToSectionIDs)[key][number], null>}`
                          :   never;
                      }[PlayersTabMode];

                export type PlayersTabModeToColumnType = { [key in PlayersTabSectionMode]: (typeof playersTabModeToColumnIDs)[key][number] };
            }
            export namespace Entities {
                export const columnIDToDisplayName = {
                    DBKey: "DB Key",
                    Location: "Location",
                    LocationCompact: { optionLabel: "Location (Compact)", headerLabel: "Location" },
                    TypeID: "Type ID",
                    Name: "Name",
                    UUID: "UUID",
                    Rotation: "Rotation",
                } as const satisfies { [key in EntitiesTabModeToColumnType[EntitiesTabSectionMode]]: string | { optionLabel: string; headerLabel: string } };

                export const entitiesTabModeToSectionIDs = {
                    simple: [null],
                } as const satisfies { [key in EntitiesTabMode]: (string | null)[] };

                export const entitiesTabModeSectionHeaderNames = {
                    simple: [null],
                } as const satisfies { [key in EntitiesTabMode]: (string | null)[] };

                export const entitiesTabModeToColumnIDs = {
                    simple: ["DBKey", "TypeID", "UUID", "Name", "Location", "LocationCompact", "Rotation"],
                } as const;

                export type EntitiesTabMode = "simple";

                export type EntitiesTabSectionModeFromEntitiesTabModeAndSectionID<
                    M extends EntitiesTabMode,
                    S extends (typeof entitiesTabModeToSectionIDs)[M][number],
                > = Extract<
                    S extends null ? M
                    : null extends S ? M | `${M}_${NonNullable<S>}`
                    : `${M}_${NonNullable<S>}`,
                    keyof typeof ConfigConstants.views.Entities.entitiesTabModeToColumnIDs
                >;

                export type EntitiesTabSectionMode =
                    | {
                          [key in EntitiesTabMode]: null extends (typeof entitiesTabModeToSectionIDs)[key][number] ? key : never;
                      }[EntitiesTabMode]
                    | {
                          [key in EntitiesTabMode]: Exclude<(typeof entitiesTabModeToSectionIDs)[key][number], null> extends string ?
                              `${key}_${Exclude<(typeof entitiesTabModeToSectionIDs)[key][number], null>}`
                          :   never;
                      }[EntitiesTabMode];

                export type EntitiesTabModeToColumnType = { [key in EntitiesTabSectionMode]: (typeof entitiesTabModeToColumnIDs)[key][number] };
            }
            export namespace Maps {
                export const columnIDToDisplayName = {
                    DBKey: "DB Key",
                    Location: "Location",
                    LocationCompact: { optionLabel: "Location (Compact)", headerLabel: "Location" },
                    Preview: "Preview",
                    ID: "ID",
                    Locked: "Locked",
                    Scale: "Scale",
                    DecorationCount: "Decoration Count",
                    FullyExplored: "Fully Explored",
                    Height: "Height",
                    ParentMapID: "Parent Map ID",
                } as const satisfies { [key in MapsTabModeToColumnType[MapsTabSectionMode]]: string | { optionLabel: string; headerLabel: string } };

                export const mapsTabModeToSectionIDs = {
                    simple: [null],
                } as const satisfies { [key in MapsTabMode]: (string | null)[] };

                export const mapsTabModeSectionHeaderNames = {
                    simple: [null],
                } as const satisfies { [key in MapsTabMode]: (string | null)[] };

                export const mapsTabModeToColumnIDs = {
                    simple: [
                        "Preview",
                        "DBKey",
                        "ID",
                        "Locked",
                        "Scale",
                        "FullyExplored",
                        "Location",
                        "LocationCompact",
                        "DecorationCount",
                        "Height",
                        "ParentMapID",
                    ],
                } as const;

                export type MapsTabMode = "simple";

                export type MapsTabSectionModeFromMapsTabModeAndSectionID<
                    M extends MapsTabMode,
                    S extends (typeof mapsTabModeToSectionIDs)[M][number],
                > = Extract<
                    S extends null ? M
                    : null extends S ? M | `${M}_${NonNullable<S>}`
                    : `${M}_${NonNullable<S>}`,
                    keyof typeof ConfigConstants.views.Maps.mapsTabModeToColumnIDs
                >;

                export type MapsTabSectionMode =
                    | {
                          [key in MapsTabMode]: null extends (typeof mapsTabModeToSectionIDs)[key][number] ? key : never;
                      }[MapsTabMode]
                    | {
                          [key in MapsTabMode]: Exclude<(typeof mapsTabModeToSectionIDs)[key][number], null> extends string ?
                              `${key}_${Exclude<(typeof mapsTabModeToSectionIDs)[key][number], null>}`
                          :   never;
                      }[MapsTabMode];

                export type MapsTabModeToColumnType = { [key in MapsTabSectionMode]: (typeof mapsTabModeToColumnIDs)[key][number] };
            }
            export namespace Ticks {
                export const columnIDToDisplayName = {
                    DBKey: "DB Key",
                    CurrentTick: "Current Tick",
                    TickCount: "Tick Count",
                } as const satisfies { [key in TicksTabModeToColumnType[TicksTabSectionMode]]: string | { optionLabel: string; headerLabel: string } };

                export const ticksTabModeToSectionIDs = {
                    simple: ["randomTicks", "pendingTicks"],
                } as const satisfies { [key in TicksTabMode]: (string | null)[] };

                export const ticksTabModeSectionHeaderNames = {
                    simple: ["Random Ticks", "Pending Ticks"],
                } as const satisfies { [key in TicksTabMode]: (string | null)[] };

                export const ticksTabModeToColumnIDs = {
                    simple_randomTicks: ["DBKey", "CurrentTick", "TickCount"],
                    simple_pendingTicks: ["DBKey", "CurrentTick", "TickCount"],
                } as const;

                export type TicksTabMode = "simple";

                export type TicksTabSectionModeFromTicksTabModeAndSectionID<
                    M extends TicksTabMode,
                    S extends (typeof ticksTabModeToSectionIDs)[M][number],
                > = Extract<
                    S extends null ? M
                    : null extends S ? M | `${M}_${NonNullable<S>}`
                    : `${M}_${NonNullable<S>}`,
                    keyof typeof ConfigConstants.views.Ticks.ticksTabModeToColumnIDs
                >;

                export type TicksTabSectionMode =
                    | {
                          [key in TicksTabMode]: null extends (typeof ticksTabModeToSectionIDs)[key][number] ? key : never;
                      }[TicksTabMode]
                    | {
                          [key in TicksTabMode]: Exclude<(typeof ticksTabModeToSectionIDs)[key][number], null> extends string ?
                              `${key}_${Exclude<(typeof ticksTabModeToSectionIDs)[key][number], null>}`
                          :   never;
                      }[TicksTabMode];

                export type TicksTabModeToColumnType = { [key in TicksTabSectionMode]: (typeof ticksTabModeToColumnIDs)[key][number] };
            }
            export namespace TickingAreas {
                export const columnIDToDisplayName = {
                    DBKey: "DB Key",
                    Dimension: "Dimension",
                    From: "From",
                    To: "To",
                    EntityID: "Entity ID",
                    Name: "Name",
                    MaxDistToPlayers: "MaxDistToPlayers",
                    IsCircle: "Is Circle",
                } as const satisfies {
                    [key in TickingAreasTabModeToColumnType[TickingAreasTabSectionMode]]: string | { optionLabel: string; headerLabel: string };
                };

                export const tickingAreasTabModeToSectionIDs = {
                    simple: [null],
                } as const satisfies { [key in TickingAreasTabMode]: (string | null)[] };

                export const tickingAreasTabModeSectionHeaderNames = {
                    simple: [null],
                } as const satisfies { [key in TickingAreasTabMode]: (string | null)[] };

                export const tickingAreasTabModeToColumnIDs = {
                    simple: ["DBKey", "Name", "Dimension", "From", "To", "IsCircle", "EntityID", "MaxDistToPlayers"],
                } as const;

                export type TickingAreasTabMode = "simple";

                export type TickingAreasTabSectionModeFromTickingAreasTabModeAndSectionID<
                    M extends TickingAreasTabMode,
                    S extends (typeof tickingAreasTabModeToSectionIDs)[M][number],
                > = Extract<
                    S extends null ? M
                    : null extends S ? M | `${M}_${NonNullable<S>}`
                    : `${M}_${NonNullable<S>}`,
                    keyof typeof ConfigConstants.views.TickingAreas.tickingAreasTabModeToColumnIDs
                >;

                export type TickingAreasTabSectionMode =
                    | {
                          [key in TickingAreasTabMode]: null extends (typeof tickingAreasTabModeToSectionIDs)[key][number] ? key : never;
                      }[TickingAreasTabMode]
                    | {
                          [key in TickingAreasTabMode]: Exclude<(typeof tickingAreasTabModeToSectionIDs)[key][number], null> extends string ?
                              `${key}_${Exclude<(typeof tickingAreasTabModeToSectionIDs)[key][number], null>}`
                          :   never;
                      }[TickingAreasTabMode];

                export type TickingAreasTabModeToColumnType = { [key in TickingAreasTabSectionMode]: (typeof tickingAreasTabModeToColumnIDs)[key][number] };
            }
            export namespace Structures {
                export const columnIDToDisplayName = {
                    DBKey: "DB Key",
                    ID: "ID",
                    Size: "Size",
                    Entities: "Entities",
                    BlockEntities: "Block Entities",
                    WorldOrigin: "World Origin",
                } as const satisfies {
                    [key in StructuresTabModeToColumnType[StructuresTabSectionMode]]: string | { optionLabel: string; headerLabel: string };
                };

                export const structuresTabModeToSectionIDs = {
                    simple: [null],
                } as const satisfies { [key in StructuresTabMode]: (string | null)[] };

                export const structuresTabModeSectionHeaderNames = {
                    simple: [null],
                } as const satisfies { [key in StructuresTabMode]: (string | null)[] };

                export const structuresTabModeToColumnIDs = {
                    simple: ["DBKey", "ID", "Size", "Entities", "BlockEntities", "WorldOrigin"],
                } as const;

                export type StructuresTabMode = "simple";

                export type StructuresTabSectionModeFromStructuresTabModeAndSectionID<
                    M extends StructuresTabMode,
                    S extends (typeof structuresTabModeToSectionIDs)[M][number],
                > = Extract<
                    S extends null ? M
                    : null extends S ? M | `${M}_${NonNullable<S>}`
                    : `${M}_${NonNullable<S>}`,
                    keyof typeof ConfigConstants.views.Structures.structuresTabModeToColumnIDs
                >;

                export type StructuresTabSectionMode =
                    | {
                          [key in StructuresTabMode]: null extends (typeof structuresTabModeToSectionIDs)[key][number] ? key : never;
                      }[StructuresTabMode]
                    | {
                          [key in StructuresTabMode]: Exclude<(typeof structuresTabModeToSectionIDs)[key][number], null> extends string ?
                              `${key}_${Exclude<(typeof structuresTabModeToSectionIDs)[key][number], null>}`
                          :   never;
                      }[StructuresTabMode];

                export type StructuresTabModeToColumnType = { [key in StructuresTabSectionMode]: (typeof structuresTabModeToColumnIDs)[key][number] };
            }
            export namespace Packs {
                export const columnIDToDisplayName = {
                    Icon: "Icon",
                    UUID: "UUID",
                    Version: "Version",
                    Name: "Name",
                    Dependencies: "Dependencies",
                    StorageLocation: "Storage Location",
                } as const satisfies { [key in PacksTabModeToColumnType[PacksTabSectionMode]]: string | { optionLabel: string; headerLabel: string } };

                export const packsTabModeToSectionIDs = {
                    active: ["resourcePacks", "behaviorPacks"],
                    inactive: ["resourcePacks", "behaviorPacks"],
                } as const satisfies { [key in PacksTabMode]: (string | null)[] };

                export const packsTabModeSectionHeaderNames = {
                    active: ["Resource Packs", "Behavior Packs"],
                    inactive: ["Resource Packs", "Behavior Packs"],
                } as const satisfies { [key in PacksTabMode]: (string | null)[] };

                export const packsTabModeToColumnIDs = {
                    active_resourcePacks: ["Icon", "UUID", "Version", "Name", "Dependencies", "StorageLocation"],
                    active_behaviorPacks: ["Icon", "UUID", "Version", "Name", "Dependencies", "StorageLocation"],
                    inactive_resourcePacks: ["Icon", "UUID", "Version", "Name", "Dependencies", "StorageLocation"],
                    inactive_behaviorPacks: ["Icon", "UUID", "Version", "Name", "Dependencies", "StorageLocation"],
                } as const;

                export type PacksTabMode = "active" | "inactive";

                export type PacksTabSectionModeFromPacksTabModeAndSectionID<
                    M extends PacksTabMode,
                    S extends (typeof packsTabModeToSectionIDs)[M][number],
                > = Extract<
                    S extends null ? M
                    : null extends S ? M | `${M}_${NonNullable<S>}`
                    : `${M}_${NonNullable<S>}`,
                    keyof typeof ConfigConstants.views.Packs.packsTabModeToColumnIDs
                >;

                export type PacksTabSectionMode =
                    | {
                          [key in PacksTabMode]: null extends (typeof packsTabModeToSectionIDs)[key][number] ? key : never;
                      }[PacksTabMode]
                    | {
                          [key in PacksTabMode]: Exclude<(typeof packsTabModeToSectionIDs)[key][number], null> extends string ?
                              `${key}_${Exclude<(typeof packsTabModeToSectionIDs)[key][number], null>}`
                          :   never;
                      }[PacksTabMode];

                export type PacksTabModeToColumnType = { [key in PacksTabSectionMode]: (typeof packsTabModeToColumnIDs)[key][number] };
            }
            export namespace World {
                export type WorldTabMode = "3D" | "2D" | "block" | "search";

                // /**
                //  * The search mode for raw tab mode.
                //  *
                //  * - `grouped`: Grouped search mode, not yet implemented.
                //  * - `client`: Client search mode, searches the client keys.
                //  * - `server`: Server search mode, searches the server keys.
                //  */
                // export type RawTabMode_SearchMode = "grouped" | "client" | "server";
            }
            export namespace ViewFiles {
                export const columnIDToDisplayName = {
                    DBKey: "DB Key",
                    FilePath: "File Path",
                    ContentType: "Content Type",
                } as const satisfies { [key in ViewFilesTabModeToColumnType[ViewFilesTabSectionMode]]: string | { optionLabel: string; headerLabel: string } };

                export const viewFilesTabModeToSectionIDs = {
                    leveldb: [null],
                    files: [null],
                } as const satisfies { [key in ViewFilesTabMode]: (string | null)[] };

                export const viewFilesTabModeSectionHeaderNames = {
                    leveldb: [null],
                    files: [null],
                } as const satisfies { [key in ViewFilesTabMode]: (string | null)[] };

                export const viewFilesTabModeToColumnIDs = {
                    leveldb: ["DBKey", "ContentType"],
                    files: ["FilePath", "ContentType"],
                } as const;

                export type ViewFilesTabMode = "leveldb" | "files";

                export type ViewFilesTabSectionModeFromViewFilesTabModeAndSectionID<
                    M extends ViewFilesTabMode,
                    S extends (typeof viewFilesTabModeToSectionIDs)[M][number],
                > = Extract<
                    S extends null ? M
                    : null extends S ? M | `${M}_${NonNullable<S>}`
                    : `${M}_${NonNullable<S>}`,
                    keyof typeof ConfigConstants.views.ViewFiles.viewFilesTabModeToColumnIDs
                >;

                export type ViewFilesTabSectionMode =
                    | {
                          [key in ViewFilesTabMode]: null extends (typeof viewFilesTabModeToSectionIDs)[key][number] ? key : never;
                      }[ViewFilesTabMode]
                    | {
                          [key in ViewFilesTabMode]: Exclude<(typeof viewFilesTabModeToSectionIDs)[key][number], null> extends string ?
                              `${key}_${Exclude<(typeof viewFilesTabModeToSectionIDs)[key][number], null>}`
                          :   never;
                      }[ViewFilesTabMode];

                export type ViewFilesTabModeToColumnType = { [key in ViewFilesTabSectionMode]: (typeof viewFilesTabModeToColumnIDs)[key][number] };
            }
        }
    }

    /**
     * A class for managing the config file.
     */
    export const config = new Config();
}

export import config = exports.config;
import { getPropertyAtPath } from "./getPropertyAtPath";

globalThis.volumeCategories = exports.volumeCategories;
globalThis.volumeCategoryDisplayMapping = exports.volumeCategoryDisplayMapping;
globalThis.config = config;
globalThis.ConfigConstants = exports.ConfigConstants;
globalThis.subConfigKeyStructure = exports.subConfigKeyStructure;

declare global {
    export import volumeCategories = exports.volumeCategories;
    export import volumeCategoryDisplayMapping = exports.volumeCategoryDisplayMapping;
    export import config = exports.config;
    export import ConfigConstants = exports.ConfigConstants;
    export import ConfigEventMap = exports.ConfigEventMap;
    export import ConfigJSON = exports.ConfigJSON;
    export import subConfigKeyStructure = exports.subConfigKeyStructure;
}
