// TEST: Test this with custom dimensions.
// TEST: Test this with custom biomes.
import { clipboard, dialog } from "@electron/remote";
import { ControlledMenu, MenuDivider, MenuHeader, MenuItem, SubMenu } from "@szhsin/react-menu";
import type { MessageBoxReturnValue } from "electron";
import {
    BiomeData,
    MCDBChunkLinkedContentTypes,
    dimensions,
    dimensionsMCCE,
    dimensionVectorDimensionToInt,
    entryContentTypeToFormatMap,
    generateChunkKeyFromIndices,
    getBiomeTypeFromID,
    getChunkKeyIndices,
    getDimensionTypesSync,
    getKeyDisplayName,
    intToDimensionVectorDimension,
    offsetToChunkBlockIndex,
    type MCDBChunkLinkedContentType,
    type Dimension,
    type DimensionLocation,
    type DimensionMCCE,
    type DimensionVectorXZ,
    type NBTSchemas,
    type Vector2,
    type Vector3,
    type VectorXZ,
    offsetToChunkBlock128Index,
    toLong,
    getPlayerNameFromUUIDSync,
} from "mcbe-leveldb";
import mergeRefs from "merge-refs";
import { existsSync } from "node:fs";
import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import type { JSX, RefObject, TargetedMouseEvent } from "preact";
import { useEffect, useRef, useState } from "preact/compat";
import * as NBT from "prismarine-nbt";
import type { EditorWidgetOverlayBarWidgetRegistry } from "./EditorWidgetOverlayBar";
import { CanvasTileEngine, useCanvasTileEngine, type EngineHandle } from "@canvas-tile-engine/react";
import { RendererCanvas } from "@canvas-tile-engine/renderer-canvas";
import { blendPixelOverBackground } from "../../src/utils/imageUtils";
import { scaleNearest } from "../../src/utils/ImageResizer";
import { getLevelChunkMetaDataForChunk } from "../integrations/WorldEdit_Bedrock";
import type { LevelDB } from "@8crafter/leveldb-zlib";
import Notice from "./Notice";
import showNumberInputDialog, { type ShowNumberInputDialogResult } from "./NumberInputDialog";
import showLocationInputDialog, { type ShowLocationInputDialogResult } from "./LocationInputDialog";
import showLocationRangeInputDialog, { type ShowLocationRangeInputDialogResult } from "./LocationRangeInputDialog";
import { stringifyError } from "../../src/utils/miscUtils";
import type {
    IntegrationWorldEditor2DOverlay,
    IntegrationWorldEditor2DOverlayConstructor,
    IntegrationWorldEditor2DOverlayLoadState,
} from "../integrations/integrationUtils";
import { integrations, type Integration, type IntegrationWithOverlays } from "../integrations";
// import { currentFpsRaw } from "./DebugOverlay";
// const mime = require("mime-types") as typeof import("mime-types");

// IDEA: Maybe make the random colors of custom biomes based on a hash of their namespaced ID rather than their numeric ID, and add a config option to set whether it should use the numeric ID or namespaced ID.
// IDEA: Maybe add a way to customize the vanilla biome colors.
// IDEA: Maybe add a way to define biome colors for custom biomes (via their namespaced ID so that it can persist across worlds, and maybe also add a way to save it to the world files so that when sending the world to someone else it can be used there too).
// IDEA: Maybe add a way for behavior packs to define the biome colors for their biomes for BWE with a specific file.
// IDEA: Add a water color render type, and make it able to read that color from resource packs too for custom biomes.

// IDEA: Add a screenshot button that takes a screenshot of the currently-in-view map without any of the overlays. It should maybe create a new canvas and render the map to it and then export it as an image.

/**
 * The layer registry for the {@link WorldEditor2D}.
 *
 * This is for registering layers for overlays from integrations.
 */
export class WorldEditor2DLayerRegistry {
    /**
     * The next index to use for a layer.
     */
    static #nextIndex: number = 1000;
    /**
     * The internal layer registry.
     */
    static readonly #registry: Map<`integration_${string}:${string}`, number> = new Map<`integration_${string}:${string}`, number>();
    /**
     * The layer registry.
     */
    public static readonly registry: ReadonlyMap<`integration_${string}:${string}`, number> = this.#registry;
    /**
     * Registers a layer.
     *
     * @param id The ID of the layer.
     * @returns The index of the layer.
     */
    public static register(id: `integration_${string}:${string}`): number {
        if (this.#registry.has(id)) return this.#registry.get(id)!;
        const index: number = this.#nextIndex++;
        this.#registry.set(id, index);
        return index;
    }
}

/**
 * The data storage object for the {@link WorldEditor2D}.
 */
export interface WorldEditor2DDataStorageObject {
    /**
     * The options for the {@link WorldEditor2D}.
     */
    worldEditor2D: {
        /**
         * The render type for the map.
         *
         * - `biomes`: Renders the biomes of the chunks.
         * - `blocks_accurate`: Renders the blocks of the chunks with accurate colors. // TODO
         * - `heightmap`: Renders the heightmap of the chunks. // TODO
         * - `blocks_map`: Renders the blocks of the chunks with their map colors. // TODO
         */
        renderType: "biomes" | "blocks_accurate" | "heightmap" | "blocks_map";
        /**
         * Whether to show the heightmap via shading over the existing rendered data.
         *
         * Does not apply to the `heightmap` render type.
         */
        heightmap: boolean;
        /**
         * The layer to render.
         *
         * - `surface`: The surface layer.
         * - `underground`: The surface layer, except if there is a cave biome (excluding the deep dark) at any y-level at that location, the cave biome will be shown instead.
         * - `bottom`: The bottom layer (y=-51). Only supported in the overworld.
         * - `<number>`: A specific y-level to render.
         */
        layer: "surface" | "underground" | "bottom" | number;
        /**
         * The zoom level for the map.
         */
        zoom: number;
        /**
         * The dimension to render.
         *
         * If a string is passed, it must be the ID of a vanilla dimension.
         *
         * If a number is passed, that number is the numeric ID of the dimension, it can be a vanilla or custom dimension.
         */
        dimension: Dimension | number;
        /**
         * The position of the center of the map.
         *
         * The position is chunk coordinates.
         */
        position: Vector2;
        /**
         * Whether to show the chunk grid overlay on the map.
         *
         * If the value is a number, then grid lines will be shown when the zoom level is at least this value.
         */
        showGrid: boolean | number;
        /**
         * Whether to show the corresponding nether or overworld coordinates and chunk coordinates in the hover details overlay when in the overworld or the nether.
         */
        showCorrespondingNetherOrOverworldCoordinates: boolean;
        /**
         * The overlays to render on the map.
         */
        dataOverlays: {
            /**
             * Renders players on the map.
             */
            players: boolean;
            /**
             * Renders entities on the map.
             *
             * @todo
             */
            entities: boolean;
            /**
             * Renders bounding boxes for spawning for structures (HardcodedSpawners and AABBVolumes).
             *
             * @todo
             */
            structureSpawningBoundingBoxes: boolean;
            /**
             * Renders portals on the map.
             */
            portals: boolean;
            // IDEA: Add villages here and any other structures that can have either their bouding box or center point be detected.
            // IDEA: Add legacy structures here (LegacyOverworldStructures, LegacyNetherStructures, and LegacyTheEndStructures).
            // IDEA: Add POI data here.
            // IDEA: Add maps here.
            // IDEA: Add block entities here.
            integrationOverlays: Map<`integration_${string}:${string}`, boolean> | boolean;
        };
    };
}

// IDEA: Maybe add a way to save some parts of the configs that are in the data storage object.

/**
 * Initializes the properties of the {@link WorldEditor2DDataStorageObject} onto the target object.
 *
 * This function mutates the original object.
 *
 * @param dataStorageObject The data storage object to initialize.
 * @returns The initialized data storage object.
 */
export function initWorldEditor2DDataStorageObjectProps<T extends object>(dataStorageObject: T): WorldEditor2DDataStorageObject & T {
    return Object.assign(dataStorageObject, {
        worldEditor2D: {
            renderType: "biomes",
            heightmap: config.views.world.modeSettings["2D"].showHeightmapDefault,
            layer: "surface",
            zoom: config.views.world.modeSettings["2D"].defaultMapScale,
            dimension: "overworld",
            position: { x: 0, y: 0 },
            showGrid: config.views.world.modeSettings["2D"].showGridDefault,
            showCorrespondingNetherOrOverworldCoordinates: true,
            dataOverlays: {
                players: true,
                entities: false,
                structureSpawningBoundingBoxes: false,
                portals: true,
                integrationOverlays: true,
            },
        },
    } satisfies WorldEditor2DDataStorageObject);
}

/**
 * The properties for the {@link WorldEditor2D} component.
 */
export interface WorldEditor2DRendererProps {
    /**
     * The tab associated with this editor.
     */
    tab: TabManagerTab;
    dataStorageObject: WorldEditor2DDataStorageObject;
    readonly?: boolean | undefined;
    // canvasRef?: RefObject<HTMLCanvasElement> | undefined;
    containerRef?: RefObject<HTMLDivElement> | undefined;
    interactionRef?: RefObject<WorldEditor2DInteraction> | undefined;
    /**
     * An optional overlay bar widget registry to allow the 2D world editor to register widgets for the overlay bar.
     *
     * @default undefined
     */
    overlayBarRegistry?: EditorWidgetOverlayBarWidgetRegistry | undefined;
}

/**
 * An interface containing methods to interacting with the 2D world editor.
 */
export interface WorldEditor2DInteraction {
    // updateMap(): void;
    $TODO?: never;
}

// IDEA: Implement multi-threading where it offloads chunk loading and image bitmap creation to separate worker threads.

/**
 * This is the fallback image to be used for chunks that have an error while loading or rendering.
 */
let FALLBACK_ERROR_CHUNK_IMAGE: Blob | "loading" | "error" | undefined;
let fallbackErrorChunkImageData: ImageData | null = null;

interface AnimatedChunkImage {
    getImageData(size: number, timestamp: number): ImageData;
    getUint32Array(size: number, timestamp: number): Uint32Array<ArrayBuffer>;
}

/**
 * This is the image to be used for chunks that are still loading.
 */
let LOADING_CHUNK_IMAGE: AnimatedChunkImage | "no_data" | "loading" | "error" | undefined;

/**
 * This is the image to be used for chunks that have not started loading yet.
 */
let LOADING_PENDING_CHUNK_IMAGE: AnimatedChunkImage | "no_data" | "loading" | "error" | undefined;

/**
 * This is the image to be used for chunks that have no data.
 */
let NO_DATA_CHUNK_IMAGE: AnimatedChunkImage | "no_data" | "loading" | "error" | undefined;

/**
 * Icons for the map.
 */
const MAP_ICONS: {
    /**
     * The image to be used for the portal icon.
     */
    portalIconImage: HTMLImageElement | "loading" | "error" | undefined;
    playerDatIconImage: HTMLImageElement | "loading" | "error" | undefined;
    lanPlayerDatIconImage: HTMLImageElement | "loading" | "error" | undefined;
    levelDatPlayerIconImage: HTMLImageElement | "loading" | "error" | undefined;
    legacyConsolePlayerIconImage: HTMLImageElement | "loading" | "error" | undefined;
    legacyPlayerIconImage: HTMLImageElement | "loading" | "error" | undefined;
    playerServerIconImage: HTMLImageElement | "loading" | "error" | undefined;
} = {
    portalIconImage: undefined,
    playerDatIconImage: undefined,
    lanPlayerDatIconImage: undefined,
    levelDatPlayerIconImage: undefined,
    legacyConsolePlayerIconImage: undefined,
    legacyPlayerIconImage: undefined,
    playerServerIconImage: undefined,
};

/**
 * The rendering layers for the map.
 */
const MAP_LAYERS = {
    chunks: 0,
    grid: 1,
    worldBorder: 51,
    portalsOverlay: 52,
    playersOverlay: 53,
} as const satisfies Record<string, number>;

// const HEIGHT_MAP_MODE: "normalized" | "difference" = "difference";
// const HEIGHT_MAP_DIFFERENCE_MODE_STRENGTH: number = 1 / 10;
// const HEIGHT_MAP_DIFFERENCE_MODE_MIN_TINT: number = 0.2; /* 0.6 */
// const HEIGHT_MAP_DIFFERENCE_MODE_MAX_TINT: number = 1.8; /* 1.4 */

// const MAX_SIMULTANEOUS_CHUNK_DELETIONS = 2;

/**
 * The background color of the map.
 */
const MAP_BACKGROUND_COLOR: [r: number, g: number, b: number] = [0x0f, 0x17, 0x2a];

function generateErrorImageData(): ImageData {
    const imageDataBuffer: Uint8ClampedArray = new Uint8ClampedArray(16 * 16 * 4);
    for (let i = 0; i < 16 * 16; i++) {
        if (Math.floor(i / 16) === 0 || Math.floor(i / 16) === 15 || i % 16 === 0 || i % 16 === 15) {
            imageDataBuffer[i * 4] = 255;
            imageDataBuffer[i * 4 + 1] = 0;
            imageDataBuffer[i * 4 + 2] = 0;
            imageDataBuffer[i * 4 + 3] = 255;
            continue;
        }
        for (let j = 0; j < 3; j++) {
            imageDataBuffer[i * 4 + j] = Math.floor(Math.random() * 256);
        }
        imageDataBuffer[i * 4 + 3] = 255;
    }
    return new ImageData(imageDataBuffer, 16, 16);
}

// https://www.chunkbase.com/apps/biome-finder
// const biomeColors = Object.fromEntries(Array.from(document.querySelector(".max-h-\\[300px\\].overflow-x-hidden.overflow-y-auto[aria-label=\"Suggestions\"][role=\"listbox\"]").querySelectorAll(`div > div.text-foreground > div[cmdk-group-items=""] > div'`)).map(v=>[v.children[2].textContent, v.children[1].style.backgroundColor])); biomeColors;
// https://minecraft.wiki/w/Biome#Biome_IDs
// const biomeNames = Object.fromEntries(Array.from(document.querySelectorAll(`[data-description="Bedrock Biome IDs"] > tbody > tr`)).map(v=>[v.children[0].children[1].textContent, v.children[1].children[0].textContent])); biomeNames;
// const biomeColorMap = Object.fromEntries(Object.entries(biomeColors).map(([k, v])=>[biomeNames[k] ? `minecraft:${biomeNames[k]}` : `/\* FIX */:${k}`, v])); biomeColorMap;
const biomeColorMap: Record<keyof (typeof BiomeData)["int_map"], `rgb(${number}, ${number}, ${number})`> &
    Record<string, `rgb(${number}, ${number}, ${number})`> = {
    "minecraft:plains": "rgb(141, 179, 96)",
    "minecraft:ice_plains": "rgb(255, 255, 255)",
    "minecraft:mushroom_island": "rgb(255, 0, 255)",
    "minecraft:savanna": "rgb(189, 178, 95)",
    "minecraft:sunflower_plains": "rgb(181, 219, 136)",
    "minecraft:ice_plains_spikes": "rgb(180, 220, 220)",
    "minecraft:forest": "rgb(5, 102, 33)",
    "minecraft:taiga": "rgb(11, 102, 89)",
    "minecraft:jungle": "rgb(83, 123, 9)",
    "minecraft:jungle_edge": "rgb(98, 139, 23)",
    "minecraft:birch_forest": "rgb(48, 116, 68)",
    "minecraft:roofed_forest": "rgb(64, 81, 26)",
    "minecraft:cold_taiga": "rgb(49, 85, 74)",
    "minecraft:mega_taiga": "rgb(89, 102, 81)",
    "minecraft:flower_forest": "rgb(45, 142, 73)",
    "minecraft:birch_forest_mutated": "rgb(88, 156, 108)",
    "minecraft:redwood_taiga_mutated": "rgb(129, 142, 121)",
    "minecraft:bamboo_jungle": "rgb(118, 142, 20)",
    "minecraft:grove": "rgb(146, 178, 160)",
    "minecraft:cherry_grove": "rgb(247, 185, 220)",
    "minecraft:pale_garden": "rgb(108, 111, 150)",
    "minecraft:dappled_forest": "rgb(154, 63, 53)",
    "minecraft:dripstone_caves": "rgb(193, 165, 143)",
    "minecraft:lush_caves": "rgb(223, 150, 52)",
    // "minecraft:deep_dark": "rgb(0, 0, 0)",
    "minecraft:deep_dark": "rgb(5, 10, 10)",
    "minecraft:sulfur_caves": "rgb(200, 200, 40)",
    "minecraft:extreme_hills": "rgb(96, 96, 96)",
    "minecraft:extreme_hills_plus_trees": "rgb(34, 85, 28)",
    "minecraft:stone_beach": "rgb(162, 162, 132)",
    "minecraft:savanna_plateau": "rgb(167, 157, 100)",
    "minecraft:extreme_hills_mutated": "rgb(136, 136, 136)",
    "minecraft:savanna_mutated": "rgb(229, 218, 135)",
    "minecraft:meadow": "rgb(140, 164, 112)",
    "minecraft:snowy_slopes": "rgb(218, 241, 241)",
    "minecraft:frozen_peaks": "rgb(234, 251, 251)",
    "minecraft:jagged_peaks": "rgb(186, 188, 182)",
    "minecraft:stony_peaks": "rgb(209, 209, 209)",
    "minecraft:swampland": "rgb(7, 249, 178)",
    "minecraft:mangrove_swamp": "rgb(36, 196, 142)",
    "minecraft:desert": "rgb(250, 148, 24)",
    "minecraft:beach": "rgb(250, 222, 85)",
    "minecraft:cold_beach": "rgb(250, 240, 192)",
    "minecraft:mesa": "rgb(217, 69, 21)",
    "minecraft:mesa_plateau_stone": "rgb(176, 151, 101)",
    "minecraft:mesa_bryce": "rgb(255, 109, 61)",
    "minecraft:ocean": "rgb(0, 0, 112)",
    "minecraft:river": "rgb(0, 0, 255)",
    "minecraft:frozen_ocean": "rgb(112, 112, 214)",
    "minecraft:frozen_river": "rgb(160, 160, 255)",
    "minecraft:deep_ocean": "rgb(0, 0, 48)",
    "minecraft:warm_ocean": "rgb(0, 0, 172)",
    "minecraft:lukewarm_ocean": "rgb(0, 0, 144)",
    "minecraft:cold_ocean": "rgb(32, 32, 112)",
    "minecraft:deep_lukewarm_ocean": "rgb(0, 0, 64)",
    "minecraft:deep_cold_ocean": "rgb(32, 32, 56)",
    "minecraft:deep_frozen_ocean": "rgb(64, 64, 144)",
    "minecraft:ice_mountains": "rgb(160, 160, 160)",
    "minecraft:mushroom_island_shore": "rgb(160, 0, 255)",
    "minecraft:desert_hills": "rgb(210, 95, 18)",
    "minecraft:taiga_hills": "rgb(22, 57, 51)",
    "minecraft:extreme_hills_edge": "rgb(114, 120, 154)",
    "minecraft:jungle_hills": "rgb(44, 66, 5)",
    "minecraft:birch_forest_hills": "rgb(31, 95, 50)",
    "minecraft:cold_taiga_hills": "rgb(36, 63, 54)",
    "minecraft:mega_taiga_hills": "rgb(69, 79, 62)",
    "minecraft:forest_hills": "rgb(80, 112, 80)",
    "minecraft:mesa_plateau": "rgb(202, 140, 101)",
    "minecraft:deep_warm_ocean": "rgb(0, 0, 80)",
    "minecraft:desert_mutated": "rgb(255, 188, 64)",
    "minecraft:taiga_mutated": "rgb(51, 142, 129)",
    "minecraft:swampland_mutated": "rgb(47, 255, 218)",
    "minecraft:jungle_mutated": "rgb(123, 163, 49)",
    "minecraft:jungle_edge_mutated": "rgb(138, 179, 63)",
    "minecraft:birch_forest_hills_mutated": "rgb(71, 135, 90)",
    "minecraft:roofed_forest_mutated": "rgb(104, 121, 66)",
    "minecraft:cold_taiga_mutated": "rgb(89, 125, 114)",
    "minecraft:redwood_taiga_hills_mutated": "rgb(109, 119, 102)",
    "minecraft:extreme_hills_plus_trees_mutated": "rgb(120, 152, 120)",
    "minecraft:savanna_plateau_mutated": "rgb(207, 197, 140)",
    "minecraft:mesa_plateau_stone_mutated": "rgb(216, 191, 141)",
    "minecraft:mesa_plateau_mutated": "rgb(242, 180, 141)",
    "minecraft:bamboo_jungle_hills": "rgb(59, 71, 10)",
    "minecraft:hell": "rgb(191, 59, 59)",
    "minecraft:soulsand_valley": "rgb(94, 56, 48)",
    "minecraft:crimson_forest": "rgb(221, 8, 8)",
    "minecraft:warped_forest": "rgb(73, 144, 123)",
    "minecraft:basalt_deltas": "rgb(64, 54, 54)",
    "minecraft:the_end": "rgb(128, 128, 255)",
    // Manual
    "minecraft:legacy_frozen_ocean": "rgb(96, 128, 192)",
};

const failedVanillaBiomeColorLookups: number[] = [];

function getBiomeColor(biomeId: number): `rgb(${number}, ${number}, ${number})` {
    if (biomeId < 10000) {
        const biomeNamespacedId = getBiomeTypeFromID(biomeId);
        const biomeColor: `rgb(${number}, ${number}, ${number})` | undefined = biomeNamespacedId ? biomeColorMap[biomeNamespacedId] : undefined;
        if (biomeColor !== undefined) return biomeColor;
        if (biomeNamespacedId !== undefined && !failedVanillaBiomeColorLookups.includes(biomeId)) {
            console.warn("Could not find biome color for", biomeNamespacedId, `(${biomeId})`);
            failedVanillaBiomeColorLookups.push(biomeId);
        } else if (!failedVanillaBiomeColorLookups.includes(biomeId)) {
            console.warn("Could not find biome color for biome with numeric ID", biomeId, "because the biome's namespaced ID could not be found");
            failedVanillaBiomeColorLookups.push(biomeId);
        }
        const color: [r: number, g: number, b: number] = biomeIdToFallbackColor(biomeId);
        return `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
    }

    // IDEA: Add mappings for custom biomes for popular add-ons.

    const color: [r: number, g: number, b: number] = biomeIdToFallbackColor(biomeId);
    return `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
}

// REVIEW: Make sure that two IDs that are close to each other won't always have similar colors.
/**
 * Converts a biome numeric ID to a fallback color.
 *
 * This is meant to be used if the color mapping cannot be found.
 *
 * @param id The biome numeric ID, should be between 0 and 65535 (inclusive).
 * @returns The fallback color.
 */
function biomeIdToFallbackColor(id: number): [r: number, g: number, b: number] {
    id &= 0xffff;

    let x: number = id;
    x ^= x << 7;
    x ^= x >> 9;
    x ^= x << 8;

    const r = (x >> 16) & 0xff;
    const g = (x >> 8) & 0xff;
    const b = x & 0xff;

    return [r, g, b];
}
/**
 * Converts a biome numeric ID to a biome namespaced ID.
 *
 * @param id The biome numeric ID, should be between 0 and 65535 (inclusive).
 * @param customBiomeIdMapping The custom biome ID mapping, if provided it will allow for the namespaced IDs of custom biomes to be resolved.
 * @returns The biome namespaced ID, or `undefined` if the ID could not be resolved.
 */
function getBiomeNamespacedIdFromNumericId(id: number, customBiomeIdMapping?: NBTSchemas.NBTSchemaTypes.BiomeIdsTable): string | undefined {
    if (id < 10000) return getBiomeTypeFromID(id);
    return customBiomeIdMapping?.value.list.value.value.find((v) => v.id.value === id)?.name.value;
}

/**
 * Gets the height range for a chunk.
 *
 * @param db The LevelDB.
 * @param chunk The chunk.
 * @param levelChunkMetaDataDictionary The level chunk meta data dictionary.
 * @param additionalInfo Additional information about the chunk.
 * @returns The height range, or `null` if the height range could not be found.
 */
// FIXME: In really old worlds this doesn't seem to treat it as such via LegacyVersion entries.
async function getHeightRangeForChunk(
    db: LevelDB,
    chunk: DimensionVectorXZ,
    levelChunkMetaDataDictionary: NBTSchemas.NBTSchemaTypes.LevelChunkMetaDataDictionary | undefined,
    additionalInfo?:
        | {
              type: "Data3D";
              subchunkCount?: number | undefined;
              dimension?: Dimension | number | undefined;
              version?: number | undefined;
              isOldWorldType?: boolean | undefined;
          }
        | {
              type: "Data2D";
              dimension?: Dimension | number | undefined;
              legacyVersion?: never; // In case this is ever needed.
              version?: number | undefined;
              isOldWorldType?: boolean | undefined;
          }
        | { type: "Data2DLegacy" | "LegacyTerrain" }
): Promise<[min: number, max: number] | null> {
    if (additionalInfo?.type === "LegacyTerrain") return [0, 128];
    if (additionalInfo?.type === "Data2DLegacy") return [0, 128];
    if (additionalInfo?.type === "Data2D" && additionalInfo.dimension === "overworld" && additionalInfo.isOldWorldType === true) return [0, 128];
    if (
        additionalInfo?.type === "Data2D" &&
        additionalInfo.dimension === "overworld" &&
        additionalInfo.isOldWorldType === undefined &&
        additionalInfo.version !== undefined &&
        additionalInfo.version > 22
    ) {
        return [0, 128];
    }
    if (additionalInfo?.type === "Data2D" && additionalInfo.dimension === "overworld") return [0, 256];
    if (additionalInfo?.type === "Data2D" && additionalInfo.dimension === "nether") return [0, 128];
    if (additionalInfo?.type === "Data2D" && additionalInfo.dimension === "the_end") return [0, 256];
    try {
        const chunkMetaData = await getLevelChunkMetaDataForChunk(db, chunk, levelChunkMetaDataDictionary);
        const heightRange = (chunkMetaData.LastSavedDimensionHeightRange ?? chunkMetaData.OriginalDimensionHeightRange).value;
        return [heightRange.min.value, heightRange.max.value];
    } catch (e) {
        if (e instanceof ReferenceError && e.message === "LevelChunkMetaDataDictionary data not found.") {
            if (additionalInfo?.type === "Data3D" && additionalInfo.subchunkCount !== undefined) {
                if (
                    additionalInfo.subchunkCount === 8 ||
                    (additionalInfo.subchunkCount === 25 && (additionalInfo.dimension === "nether" || additionalInfo.dimension === 1))
                ) {
                    return [0, 128];
                }
                if (
                    additionalInfo.subchunkCount === 16 ||
                    (additionalInfo.subchunkCount === 25 && (additionalInfo.dimension === "the_end" || additionalInfo.dimension === 2))
                ) {
                    return [0, 256];
                }
                if (
                    additionalInfo.subchunkCount === 24 ||
                    (additionalInfo.subchunkCount === 25 && (additionalInfo.dimension === "overworld" || additionalInfo.dimension === 0))
                ) {
                    return [-64, 320];
                }

                if (
                    additionalInfo.version !== undefined &&
                    additionalInfo.version < 39 &&
                    additionalInfo.subchunkCount === 32 &&
                    (additionalInfo.dimension === "overworld" || additionalInfo.dimension === 0) &&
                    additionalInfo.isOldWorldType === false
                ) {
                    return [-64, 320];
                }
                // TEST: Figure out what happens if a 1.17.41.1 old world with the C&C experimental toggle has the toggle disabled.
                // TEST: Figure out what happens if a 1.17.41.1 old world with the C&C experimental toggle is changed to an infinite world. Maybe it will lower the terrain to be a much lower y level? In which case the below logic is perfect.
                // NOTE: The above two tests apply to the duplicate of the below code inside of the missing meta data hash handling below.
                if (
                    additionalInfo.version !== undefined &&
                    additionalInfo.version < 39 && // Version 35 fixed the old world type to use Data2D instead of Data3D.
                    additionalInfo.subchunkCount === 32 &&
                    (additionalInfo.dimension === "overworld" || additionalInfo.dimension === 0) &&
                    additionalInfo.isOldWorldType === true
                ) {
                    return [0, 128];
                }

                // In version 1.18.0.22, the only way for an updated chunk to have 32 subchunks is if it was from an old world type, where new Data2D keys were generated and the Data3D keys were left alone.
                if (
                    additionalInfo.version !== undefined &&
                    additionalInfo.version > 34 &&
                    additionalInfo.version < 37 &&
                    additionalInfo.subchunkCount === 32 &&
                    (additionalInfo.dimension === "overworld" || additionalInfo.dimension === 0)
                ) {
                    return [0, 128];
                }

                // In version 1.18.0.22, the old world type's Data3D keys were not updated to have 65 subchunks.
                if (
                    additionalInfo.version !== undefined &&
                    additionalInfo.version > 34 &&
                    additionalInfo.version < 37 &&
                    additionalInfo.subchunkCount === 65 &&
                    (additionalInfo.dimension === "overworld" || additionalInfo.dimension === 0)
                ) {
                    return [-64, 320];
                }
            }
        } else if (e instanceof ReferenceError && e.message === "Level chunk meta data hash not found.") {
            if (additionalInfo?.type === "Data3D" && additionalInfo.subchunkCount !== undefined) {
                if (
                    additionalInfo.subchunkCount === 8 ||
                    (additionalInfo.subchunkCount === 25 && (additionalInfo.dimension === "nether" || additionalInfo.dimension === 1))
                ) {
                    return [0, 128];
                }
                if (
                    additionalInfo.subchunkCount === 16 ||
                    (additionalInfo.subchunkCount === 25 && (additionalInfo.dimension === "the_end" || additionalInfo.dimension === 2))
                ) {
                    return [0, 256];
                }
                if (
                    additionalInfo.subchunkCount === 24 ||
                    (additionalInfo.subchunkCount === 25 && (additionalInfo.dimension === "overworld" || additionalInfo.dimension === 0))
                ) {
                    return [-64, 320];
                }

                if (
                    additionalInfo.version !== undefined &&
                    additionalInfo.version < 39 &&
                    additionalInfo.subchunkCount === 32 &&
                    (additionalInfo.dimension === "overworld" || additionalInfo.dimension === 0) &&
                    additionalInfo.isOldWorldType === false
                ) {
                    return [-64, 320];
                }
                if (
                    additionalInfo.version !== undefined &&
                    additionalInfo.version < 39 && // Version 35 fixed the old world type to use Data2D instead of Data3D.
                    additionalInfo.subchunkCount === 32 &&
                    (additionalInfo.dimension === "overworld" || additionalInfo.dimension === 0) &&
                    additionalInfo.isOldWorldType === true
                ) {
                    return [0, 128];
                }

                // In version 1.18.0.22, the only way for an updated chunk to have 32 subchunks is if it was from an old world type, where new Data2D keys were generated and the Data3D keys were left alone.
                if (
                    additionalInfo.version !== undefined &&
                    additionalInfo.version > 34 &&
                    additionalInfo.version < 37 &&
                    additionalInfo.subchunkCount === 32 &&
                    (additionalInfo.dimension === "overworld" || additionalInfo.dimension === 0)
                ) {
                    return [0, 128];
                }

                // In version 1.18.0.22, the old world type's Data3D keys were not updated to have 65 subchunks.
                if (
                    additionalInfo.version !== undefined &&
                    additionalInfo.version > 34 &&
                    additionalInfo.version < 37 &&
                    additionalInfo.subchunkCount === 65 &&
                    (additionalInfo.dimension === "overworld" || additionalInfo.dimension === 0)
                ) {
                    return [-64, 320];
                }
            }
        }
        return null;
    }
}

/**
 * An image item for the 2D world editor.
 */
export interface WorldEditor2DMapImageItem extends Omit<import("@canvas-tile-engine/react").ImageItem, never> {
    meta:
        | {
              type: `integration_${string}:${string}`;
              overlay: IntegrationWorldEditor2DOverlay;
              [key: PropertyKey]: unknown;
          }
        | {
              type: "portal";
              // TEMP: The NonNullable is temporary until the NBT schema is fixed.
              value: NonNullable<NonNullable<NBTSchemas.NBTSchemaTypes.Portals["value"]["data"]>["value"]["PortalRecords"]>["value"]["value"][number];
          }
        | ({
              type: "player";
              newerDataAvailableForPlayer?: boolean | undefined;
          } & (
              | {
                    playerType: "PlayerDat";
                    serverValue: NBTSchemas.NBTSchemaTypes.PlayerDat;
                    name?: string | null | undefined;
                }
              | {
                    playerType: "LANPlayerDat";
                    serverValue: NBTSchemas.NBTSchemaTypes.LANPlayerDat;
                    name?: string | null | undefined;
                    rakNetId: bigint;
                }
              | {
                    playerType: "LevelDatPlayer";
                    serverValue: NBTSchemas.NBTSchemaTypes.FileBasedStoragePlayerData;
                    name?: string | null | undefined;
                }
              | {
                    playerType: "LegacyConsolePlayer";
                    serverValue: NBT.Compound /* TEMP: Replace this once the LegacyConsolePlayer NBT schema is added. */;
                    serverKey: Buffer;
                    name?: string | null | undefined;
                }
              | {
                    // This is for the Player keys that used the same format as the PlayerClient keys.
                    playerType: "LegacyPlayer";
                    serverValue: NBT.Compound /* TEMP: Replace this once the LegacyPlayer NBT schema is added. */;
                    serverKey: Buffer;
                    name?: string | null | undefined;
                }
              | {
                    playerType: "PlayerServer";
                    serverValue: NBTSchemas.NBTSchemaTypes.Player;
                    serverKey: Buffer;
                    clientValues?: NBTSchemas.NBTSchemaTypes.PlayerClient[] | null | undefined;
                    clientKeys?: Buffer[] | null | undefined;
                    name?: string | null | undefined;
                    specialPlayerKeyType?: "~local_player" | "~local_player.Editor" | null | undefined;
                }
          ))
        | {
              type: "entity";
              value: NBTSchemas.NBTSchemaTypes.ActorPrefixOrEntity;
          }
        | {
              /**
               * A custom type.
               */
              type: `${string}:${string}`;
          };
}

/**
 * An image item from an integration for the 2D world editor.
 */
export interface WorldEditor2DIntegrationMapImageItem<
    Overlay extends IntegrationWorldEditor2DOverlay = IntegrationWorldEditor2DOverlay<object, { type: `integration_${string}:${string}` }>,
> extends Omit<import("@canvas-tile-engine/react").ImageItem, never> {
    meta: {
        type: `integration_${string}:${string}`;
        overlay: Overlay;
    };
}

/**
 * The 2D world editor.
 *
 * @param props The props for the component.
 * @returns The JSX element.
 *
 * @throws {Error} If the data type is invalid or not supported by the 2D world editor.
 */
export function WorldEditor2D(props: WorldEditor2DRendererProps): JSX.Element {
    if (props.tab.type !== "world" && props.tab.type !== "leveldb") {
        return (
            <Notice
                title="Unsupported Tab Type"
                subtitle={`The world map is not supported for tabs of type ${String(props.tab.type)}.`}
                detail={null}
                image="nothing_to_see"
            />
        );
    }
    const formatter = new Intl.NumberFormat();
    const containerRef: RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
    // const canvasRef: RefObject<HTMLCanvasElement> = useRef<HTMLCanvasElement>(null);
    if (FALLBACK_ERROR_CHUNK_IMAGE === undefined) {
        FALLBACK_ERROR_CHUNK_IMAGE = "loading";
        fetch("resource://images/ui/misc/bug_pack_icon_16x.png")
            .then(async (response: Response): Promise<Blob> => await response.blob())
            .then(async (blob: Blob): Promise<void> => {
                FALLBACK_ERROR_CHUNK_IMAGE = blob;
                const imageBitmap = await createImageBitmap(blob);
                const canvas = new OffscreenCanvas(imageBitmap.width, imageBitmap.height);
                const ctx: OffscreenCanvasRenderingContext2D = canvas.getContext("2d")!;
                ctx.drawImage(imageBitmap, 0, 0);
                fallbackErrorChunkImageData = ctx.getImageData(0, 0, imageBitmap.width, imageBitmap.height);
            })
            .catch((error: unknown): void => {
                FALLBACK_ERROR_CHUNK_IMAGE = "error";
                console.error("Error while fetching the fallback error chunk image:", error);
                fallbackErrorChunkImageData = generateErrorImageData();
            });
    }
    if (LOADING_CHUNK_IMAGE === undefined) {
        void 0;
        // LOADING_CHUNK_IMAGE = "loading";
        // fetch("resource://images/ui/misc/bug_pack_icon_16x.png")
        //     .then((response: Response): Promise<Blob> => response.blob())
        //     .then((blob: Blob): void => void (LOADING_CHUNK_IMAGE = blob))
        //     .catch((error: unknown): void => {
        //         LOADING_CHUNK_IMAGE = "error";
        //         console.error("Error while fetching the fallback error chunk image:", error);
        //     });
        // LOADING_CHUNK_IMAGE = "no_data";
        LOADING_CHUNK_IMAGE = {
            getImageData(size: number, timestamp: number): ImageData {
                size = Math.round(size);
                const totalPixels = size * size;
                const view32 = new Uint32Array(totalPixels);
                const fadeOpacity: number = ((0.5 + Math.sin((timestamp / 1000) * Math.PI) * 0.5) * 0.2475 + 0.025) * 255;
                const packedPixel32 = ((fadeOpacity | 0) << 24) | (255 << 16) | (26 << 8) | 255;
                view32.fill(packedPixel32);
                return new ImageData(new Uint8ClampedArray(view32.buffer), size, size);
            },
            getUint32Array(size: number, timestamp: number): Uint32Array<ArrayBuffer> {
                size = Math.round(size);
                const totalPixels = size * size;
                const view32 = new Uint32Array(totalPixels);
                const fadeOpacity = ((0.5 + Math.sin((timestamp / 1000) * Math.PI) * 0.5) * 0.2475 + 0.025) * 255;
                // if (fadeOpacity > 255) fadeOpacity = 255;
                // else if (fadeOpacity < 0) fadeOpacity = 0;
                const packedPixel32 = ((fadeOpacity | 0) << 24) | (255 << 16) | (26 << 8) | 255;
                view32.fill(packedPixel32);
                return view32;
            },
            // getImageData(size: number, timestamp: number): ImageData {
            //     size = Math.round(size);
            //     const rawPixels: Uint8ClampedArray = new Uint8ClampedArray(size * size * 4);
            //     const fadeOpacity: number = ((0.5 + Math.sin((timestamp / 1000) * Math.PI) * 0.5) * 0.2475 + 0.025) * 255;
            //     for (let i = 0; i < rawPixels.length; i += 4) rawPixels.set([255, 26, 255, fadeOpacity], i);
            //     return new ImageData(rawPixels, size, size);
            // },
            // getImageData(size: number, timestamp: number): ImageData {
            //     const imageSize: [width: number, height: number] = [1, 1];
            //     const rawPixels: Uint8ClampedArray = new Uint8ClampedArray(imageSize[0] * imageSize[1] * 4);
            //     const fadeBrightness: number = 0.5 + Math.sin((timestamp / 1000) * Math.PI) * 0.5;
            //     rawPixels.set([fadeBrightness, fadeBrightness, fadeBrightness, 255], 0);
            //     const imgData = new ImageData(rawPixels, ...imageSize);
            //     const src = new OffscreenCanvas(...imageSize);
            //     const sctx: OffscreenCanvasRenderingContext2D = src.getContext("2d")!;
            //     sctx.putImageData(imgData, 0, 0);
            //     const dst = new OffscreenCanvas(size, size);
            //     const dctx: OffscreenCanvasRenderingContext2D = dst.getContext("2d")!;
            //     dctx.imageSmoothingEnabled = false;
            //     dctx.drawImage(src, 0, 0, dst.width, dst.height);
            //     return dctx.getImageData(0, 0, dst.width, dst.height);
            // },
        };
    }
    if (LOADING_PENDING_CHUNK_IMAGE === undefined) {
        void 0;
        LOADING_PENDING_CHUNK_IMAGE = {
            getImageData(size: number, timestamp: number): ImageData {
                size = Math.round(size);
                const totalPixels = size * size;
                const view32 = new Uint32Array(totalPixels);
                const fadeOpacity: number = ((0.5 + Math.sin((timestamp / 1000) * Math.PI) * 0.5) * 0.2475 + 0.025) * 255;
                const color: [r: number, g: number, b: number, a: number] = blendPixelOverBackground(255, 255, 255, fadeOpacity, ...MAP_BACKGROUND_COLOR);
                const packedPixel32 = ((color[3] | 0) << 24) | ((color[2] | 0) << 16) | ((color[1] | 0) << 8) | (color[0] | 0);
                view32.fill(packedPixel32);
                return new ImageData(new Uint8ClampedArray(view32.buffer), size, size);
            },
            getUint32Array(size: number, timestamp: number): Uint32Array<ArrayBuffer> {
                size = Math.round(size);
                const totalPixels = size * size;
                const view32 = new Uint32Array(totalPixels);
                const fadeOpacity: number = ((0.5 + Math.sin((timestamp / 1000) * Math.PI) * 0.5) * 0.2475 + 0.025) * 255;
                const color: [r: number, g: number, b: number, a: number] = blendPixelOverBackground(255, 255, 255, fadeOpacity, ...MAP_BACKGROUND_COLOR);
                const packedPixel32 = ((color[3] | 0) << 24) | ((color[2] | 0) << 16) | ((color[1] | 0) << 8) | (color[0] | 0);
                view32.fill(packedPixel32);
                return view32;
            },
            // getImageData(size: number, timestamp: number): ImageData {
            //     size = Math.round(size);
            //     const rawPixels: Uint8ClampedArray = new Uint8ClampedArray(size * size * 4);
            //     const fadeOpacity: number = ((0.5 + Math.sin((timestamp / 1000) * Math.PI) * 0.5) * 0.2475 + 0.025) * 255;
            //     const color: [r: number, g: number, b: number, a: number] = blendPixelOverBackground(255, 255, 255, fadeOpacity, ...MAP_BACKGROUND_COLOR);
            //     for (let i = 0; i < rawPixels.length; i += 4) rawPixels.set(color, i);
            //     return new ImageData(rawPixels, size, size);
            // },
        };
    }
    if (NO_DATA_CHUNK_IMAGE === undefined) {
        void 0;
        // NO_DATA_CHUNK_IMAGE = {
        //     getImageData(size: number, _timestamp: number): ImageData {
        //         size = Math.round(size);
        //         const rawPixels: Uint8ClampedArray = new Uint8ClampedArray(size * size * 4);
        //         const color: [r: number, g: number, b: number, a: number] = [...MAP_BACKGROUND_COLOR, 255];
        //         for (let i = 0; i < rawPixels.length; i += 4) rawPixels.set(color, i);
        //         return new ImageData(rawPixels, size, size);
        //     },
        // };
        // NO_DATA_CHUNK_IMAGE = "loading";
        // fetch("resource://images/ui/misc/bug_pack_icon_16x.png")
        //     .then((response: Response): Promise<Blob> => response.blob())
        //     .then((blob: Blob): void => void (NO_DATA_CHUNK_IMAGE = blob))
        //     .catch((error: unknown): void => {
        //         NO_DATA_CHUNK_IMAGE = "error";
        //         console.error("Error while fetching the no data chunk image:", error);
        //     });
        NO_DATA_CHUNK_IMAGE = "no_data";
    }
    if (MAP_ICONS.portalIconImage === undefined) {
        MAP_ICONS.portalIconImage = "loading";
        const imageElement = new Image();
        imageElement.src = "resource://images/ui/glyphs/realmPortalSmall_24x.png";
        imageElement.onload = (): void => void (MAP_ICONS.portalIconImage = imageElement);
        imageElement.onerror = (error: unknown): void => {
            console.error("Error while loading the portal icon image:", error);
            MAP_ICONS.portalIconImage = "error";
        };
    }
    if (MAP_ICONS.playerDatIconImage === undefined) {
        MAP_ICONS.playerDatIconImage = "loading";
        const imageElement = new Image();
        imageElement.src = "resource://images/ui/glyphs/icon_steve.png"; // REVIEW: Maybe this should use icon_steve_dat.png instead, or maybe only when newer data is present.
        imageElement.onload = (): void => void (MAP_ICONS.playerDatIconImage = imageElement);
        imageElement.onerror = (error: unknown): void => {
            console.error("Error while loading the player.dat icon image:", error);
            MAP_ICONS.playerDatIconImage = "error";
        };
    }
    if (MAP_ICONS.lanPlayerDatIconImage === undefined) {
        MAP_ICONS.lanPlayerDatIconImage = "loading";
        const imageElement = new Image();
        imageElement.src = "resource://images/ui/glyphs/icon_steve.png"; // REVIEW: Maybe this should use icon_steve_lan.png instead, or maybe only when newer data is present.
        imageElement.onload = (): void => void (MAP_ICONS.lanPlayerDatIconImage = imageElement);
        imageElement.onerror = (error: unknown): void => {
            console.error("Error while loading the players/<PlayerID>.dat icon image:", error);
            MAP_ICONS.lanPlayerDatIconImage = "error";
        };
    }
    if (MAP_ICONS.levelDatPlayerIconImage === undefined) {
        MAP_ICONS.levelDatPlayerIconImage = "loading";
        const imageElement = new Image();
        imageElement.src = "resource://images/ui/glyphs/icon_steve.png"; // REVIEW: Maybe this should use icon_steve_dat.png instead, or maybe only when newer data is present.
        imageElement.onload = (): void => void (MAP_ICONS.levelDatPlayerIconImage = imageElement);
        imageElement.onerror = (error: unknown): void => {
            console.error("Error while loading the level.dat player icon image:", error);
            MAP_ICONS.levelDatPlayerIconImage = "error";
        };
    }
    if (MAP_ICONS.legacyConsolePlayerIconImage === undefined) {
        MAP_ICONS.legacyConsolePlayerIconImage = "loading";
        const imageElement = new Image();
        imageElement.src = "resource://images/ui/glyphs/icon_steve_console.png"; // REVIEW: Maybe this should use icon_steve.png instead, or maybe only when newer data is not present.
        imageElement.onload = (): void => void (MAP_ICONS.legacyConsolePlayerIconImage = imageElement);
        imageElement.onerror = (error: unknown): void => {
            console.error("Error while loading the legacy console player icon image:", error);
            MAP_ICONS.legacyConsolePlayerIconImage = "error";
        };
    }
    if (MAP_ICONS.legacyPlayerIconImage === undefined) {
        MAP_ICONS.legacyPlayerIconImage = "loading";
        const imageElement = new Image();
        imageElement.src = "resource://images/ui/glyphs/icon_steve.png"; // REVIEW: Maybe this should use a custom icon like icon_steve_legacy instead, or maybe only when newer data is present.
        imageElement.onload = (): void => void (MAP_ICONS.legacyPlayerIconImage = imageElement);
        imageElement.onerror = (error: unknown): void => {
            console.error("Error while loading the legacy player icon image:", error);
            MAP_ICONS.legacyPlayerIconImage = "error";
        };
    }
    // IDEA: Maybe make ~local_player and ~local_player.Editor have unique icons.
    if (MAP_ICONS.playerServerIconImage === undefined) {
        MAP_ICONS.playerServerIconImage = "loading";
        const imageElement = new Image();
        imageElement.src = "resource://images/ui/glyphs/icon_steve.png"; // REVIEW: Maybe this should use icon_steve_server.png instead.
        imageElement.onload = (): void => void (MAP_ICONS.playerServerIconImage = imageElement);
        imageElement.onerror = (error: unknown): void => {
            console.error("Error while loading the player icon image:", error);
            MAP_ICONS.playerServerIconImage = "error";
        };
    }

    let stopCurrentInteraction: (() => void) | undefined;
    // function updateMap(): void {
    //     data = (
    //         props.dataStorageObject.dataType === "NBT" ? props.dataStorageObject.data.parsed
    //         : props.dataStorageObject.dataType === "NBTCompound" ? props.dataStorageObject.data
    //         : props.dataStorageObject.data) as NBTSchemas.NBTSchemaTypes.Map;
    //     const canvas: HTMLCanvasElement = canvasRef.current!;
    //     const context: CanvasRenderingContext2D = canvas.getContext("2d")!;
    //     context.clearRect(0, 0, canvas.width, canvas.height);
    //     for (let i: number = 0; i < data.value.colors.value.length / 4; i++) {
    //         const r: number = data.value.colors.value[i * 4]! & 0xff;
    //         const g: number = data.value.colors.value[i * 4 + 1]! & 0xff;
    //         const b: number = data.value.colors.value[i * 4 + 2]! & 0xff;
    //         const a: number = data.value.colors.value[i * 4 + 3]! & 0xff;
    //         context.fillStyle = `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}${a
    //             .toString(16)
    //             .padStart(2, "0")}`;
    //         context.fillRect(i % 128, Math.floor(i / 128), 1, 1);
    //     }
    // }
    if (props.interactionRef) {
        props.interactionRef.current = {
            // updateMap: updateMap,
        };
    }
    // function markTabAsModified(): void {
    //     if (props.tab) {
    //         props.tab.hasUnsavedChanges = true;
    //         if (props.tab.target.type === "LevelDBEntry") {
    //             props.tab.parentTab.setLevelDBIsModified();
    //         } else {
    //             props.tab.parentTab.setFileAsModified(props.tab.target.path);
    //         }
    //     }
    // }

    let levelDatLoaded: boolean | "loading" | "error" | "no_data" = false;
    let levelDatLoadCompletedCallbackCalledWhileReady: boolean = false;
    let levelDatStorageVersion: number | null | undefined;
    let isOldWorld: boolean | null | undefined;
    let worldSpawn: DimensionLocation | null | undefined;
    let worldBorder: { from: VectorXZ; to: VectorXZ } | null | undefined;
    let netherScale: number | null | undefined;
    // let legacySeed: number | null | undefined;
    // IDEA: Maybe add a button to open the current seed in Chunk Base.
    // let randomSeed: bigint | null | undefined;
    let levelDatPlayer: NBTSchemas.NBTSchemaTypes.FileBasedStoragePlayerData | null | undefined;
    let chunksDat: NBTSchemas.NBTSchemaTypes.ChunksDat | "loading" | "error" | "no_data" | false | undefined;
    function unloadLevelDatData(): void {
        levelDatLoaded = false;
        levelDatStorageVersion = undefined;
        isOldWorld = undefined;
        worldSpawn = undefined;
        worldBorder = undefined;
        netherScale = undefined;
        // legacySeed = undefined;
        // randomSeed = undefined;
        levelDatPlayer = undefined;
    }
    async function loadNeededDataFromLevelDat(): Promise<void> {
        levelDatLoaded = "loading";
        try {
            if (props.tab.type === "leveldb") {
                levelDatLoaded = "no_data";
                isOldWorld = null;
                worldSpawn = null;
                worldBorder = null;
                netherScale = null;
                // legacySeed = null;
                // randomSeed = null;
                chunksDat = false;
                return;
            }
            if (props.tab.type !== "world") return;
            const filePath: string = path.join(props.tab.tempPath ?? props.tab.path, "level.dat");
            if (!existsSync(filePath)) throw new ReferenceError(`Could not find the level.dat file: ${filePath}`);
            let levelDat: NBTSchemas.NBTSchemaTypes.LevelDat;
            try {
                levelDat = await entryContentTypeToFormatMap.LevelDat.parse(await readFile(filePath));
            } catch (e) {
                console.error("Error while parsing the level.dat file while loading needed data from level.dat:", e, "filePath:", filePath);
                const fallbackFilePath: string = path.join(props.tab.tempPath ?? props.tab.path, "level.dat_old");
                if (!existsSync(fallbackFilePath)) throw new ReferenceError(`Could not find the level.dat_old file: ${fallbackFilePath}`, { cause: e });
                try {
                    levelDat = await entryContentTypeToFormatMap.LevelDat.parse(await readFile(fallbackFilePath));
                } catch (e) {
                    console.error(
                        "Error while parsing the level.dat_old file as a fallback while loading needed data from level.dat:",
                        e,
                        "fallbackFilePath:",
                        fallbackFilePath
                    );
                    levelDatLoaded = "error";
                    return;
                }
            }
            if (levelDat.value.StorageVersion) levelDatStorageVersion = levelDat.value.StorageVersion.value;
            else levelDatStorageVersion = null;
            // if (levelDat.value.LegacySeed) legacySeed = levelDat.value.LegacySeed.value;
            // else legacySeed = null;
            // if (levelDat.value.RandomSeed) randomSeed = toLong(levelDat.value.RandomSeed.value);
            // else randomSeed = null;
            if (levelDat.value.Generator) isOldWorld = levelDat.value.Generator.value === 0;
            else isOldWorld = null;
            if (levelDat.value.SpawnX && levelDat.value.SpawnY && levelDat.value.SpawnZ) {
                worldSpawn = {
                    x: levelDat.value.SpawnX.value,
                    y: levelDat.value.SpawnY.value,
                    z: levelDat.value.SpawnZ.value,
                    // NOTE: If a way is added to set the world spawn to be in a different dimension, it should be added here.
                    dimension: "overworld",
                };
            } else worldSpawn = null;
            // FIXME: In Pocket Edition v0.9.0 Alpha, this did not have limitedWorldDepth or limitedWorldWidth, only LimitedWorldOriginX, LimitedWorldOriginY, and LimitedWorldOriginZ.
            // REVIEW: This may be incorrect for other old world sizes, try changing the associated LevelDat properties and comparing the real world border to the one calculated here.
            if (
                levelDat.value.Generator?.value === 0 &&
                levelDat.value.LimitedWorldOriginX &&
                levelDat.value.LimitedWorldOriginZ &&
                levelDat.value.limitedWorldWidth &&
                levelDat.value.limitedWorldDepth
            ) {
                // LimitedWorldOriginX: 52,
                // LimitedWorldOriginY: 32767,
                // LimitedWorldOriginZ: 4,
                // limitedWorldDepth: 16,
                // limitedWorldWidth: 16,
                // border is from -192, -224 to 303, 239
                const originX = Math.floor(levelDat.value.LimitedWorldOriginX.value / 16) * 16;
                const originZ = Math.floor(levelDat.value.LimitedWorldOriginZ.value / 16) * 16;

                // BUG: On a 1.18.0.22 beta world using the old world type, this gave incorrect results:
                // LimitedWorldOriginX: 308,
                // LimitedWorldOriginY: 32767,
                // LimitedWorldOriginZ: 24,
                // limitedWorldDepth: 16,
                // limitedWorldWidth: 16,
                // border is from 176, -112 to 431, 143
                // but this calculated the border as from 64, -208 to 559, 255

                const widthChunks = levelDat.value.limitedWorldWidth.value;
                const depthChunks = levelDat.value.limitedWorldDepth.value;

                worldBorder = {
                    from: {
                        x: originX - (widthChunks - 1) * 16,
                        z: originZ - (depthChunks - 2) * 16,
                    },
                    to: {
                        x: originX + widthChunks * 16 - 1,
                        z: originZ + (depthChunks - 1) * 16 - 1,
                    },
                };
            } else worldBorder = null;
            if (levelDat.value.NetherScale) netherScale = levelDat.value.NetherScale.value;
            else netherScale = null;
            if (levelDat.value.Player) levelDatPlayer = levelDat.value.Player;
            else levelDatPlayer = null;
            levelDatLoaded = true;
        } catch (e) {
            console.error("Error while loading needed data from level.dat:", e);
            if (levelDatLoaded === "loading") levelDatLoaded = "error";
        } finally {
            onLevelDatDataChanged();
        }
    }
    function drawWorldBorder(): void {
        if (!engineRef.current?.isReady) return;
        engineRef.current.clearLayer(51);
        if (worldBorder) {
            engineRef.current.drawRect(
                {
                    x: (worldBorder.to.x + 1 + worldBorder.from.x) / 32 - 0.5,
                    y: (worldBorder.to.z + 1 + worldBorder.from.z) / 32 - 0.5,
                    width: (worldBorder.to.x + 1 - worldBorder.from.x) / 16,
                    height: (worldBorder.to.z + 1 - worldBorder.from.z) / 16,
                    style: { strokeStyle: "#00ffff", lineWidth: 2 },
                },
                2
            );
        }
    }
    function onLevelDatDataChanged(): void {
        if (!engineRef.current?.isReady) return;
        levelDatLoadCompletedCallbackCalledWhileReady = true;
        if (levelDatLoaded === true) {
            drawWorldBorder();
            // For versions prior to Pocket Edition v0.9.0 Alpha.
            if ((levelDatStorageVersion ?? NaN) <= 3 || existsSync(path.join(props.tab.tempPath ?? props.tab.path, "importedchunks.dat"))) {
                if (chunksDat !== "loading") {
                    chunksDat = "loading";
                    void loadChunksDat();
                }
            } else chunksDat = false;
        } else if (levelDatLoaded === "error" || levelDatLoaded === "no_data") {
            // For versions prior to Pocket Edition v0.9.0 Alpha.
            if (
                existsSync(path.join(props.tab.tempPath ?? props.tab.path, "chunks.dat")) ||
                existsSync(path.join(props.tab.tempPath ?? props.tab.path, "importedchunks.dat"))
            ) {
                if (chunksDat !== "loading") {
                    chunksDat = "loading";
                    void loadChunksDat();
                }
            } else chunksDat = false;
        }
        if (levelDatLoaded !== false && levelDatLoaded !== "loading") {
            if (playerDataEntries === undefined || playerDataEntries === "error") void loadPlayerDataEntries();
        }
    }
    async function loadChunksDat(): Promise<void> {
        chunksDat = "loading";
        try {
            const filePath: string = path.join(props.tab.tempPath ?? props.tab.path, "chunks.dat");
            if (!existsSync(filePath)) {
                chunksDat = "no_data";
                return;
            }
            chunksDat = entryContentTypeToFormatMap.ChunksDat.parse(await readFile(filePath));
            if (worldBorder === null && (levelDatStorageVersion ?? NaN) <= 3) {
                const range = {
                    from: { x: Infinity, z: Infinity },
                    to: { x: -Infinity, z: -Infinity },
                };
                for (let x = 0; x < chunksDat.value.chunks.value.value.length; x++) {
                    const column = chunksDat.value.chunks.value.value[x];
                    if (!column) continue;
                    for (let z = 0; z < column.value.length; z++) {
                        if (column.value[z]?.update_map.value.value.length !== 256) continue;
                        if (x < range.from.x) range.from.x = x;
                        if (x > range.to.x) range.to.x = x;
                        if (z < range.from.z) range.from.z = z;
                        if (z > range.to.z) range.to.z = z;
                    }
                }
                if ([range.from.x, range.from.z, range.to.x, range.to.z].every(Number.isFinite)) {
                    worldBorder = {
                        from: { x: range.from.x * 16, z: range.from.z * 16 },
                        to: { x: (range.to.x + 1) * 16 - 1, z: (range.to.z + 1) * 16 - 1 },
                    };
                    drawWorldBorder();
                }
            }
        } catch (e) {
            console.error("Error while loading chunks.dat:", e);
            if (chunksDat === "loading") chunksDat = "error";
        }
    }
    void loadNeededDataFromLevelDat();

    useEffect((): (() => void) => {
        const widgetID: string = `WorldEditor2D_${Date.now()}_${Math.floor(Math.random() * 1000000)}`;
        if (engineRef.current?.isReady) {
            if (levelDatLoaded === true && !levelDatLoadCompletedCallbackCalledWhileReady) onLevelDatDataChanged();
            // updateMap();
            // stopCurrentInteraction = void function a(): void {};
            stopCurrentInteraction = void function stopCurrentInteractionCallback(): void {
                // TODO
                stopCurrentInteraction = undefined;
            };
            if (props.overlayBarRegistry) {
                props.overlayBarRegistry.registerWidget(
                    <>
                        <div class="widget-overlay tabbed-selector float-right" style={{ float: "right" }}>
                            <button
                                type="button"
                                title="Filter Biomes"
                                class="image-only-button"
                                onMouseDown={(event: TargetedMouseEvent<HTMLButtonElement>): void => {
                                    event.currentTarget.dataset.preventImmediateReopen = "false";
                                    if (!dimensionSwitcherContextMenuInteractionRef.current) return;
                                    if (!dimensionSwitcherContextMenuInteractionRef.current.isOpen) return;
                                    event.currentTarget.dataset.preventImmediateReopen = "true";
                                    dimensionSwitcherContextMenuInteractionRef.current.setOpen(false);
                                }}
                                onClick={(event: TargetedMouseEvent<HTMLButtonElement>): void => {
                                    // TODO
                                    if (event.currentTarget.dataset.preventImmediateReopen === "true") {
                                        event.currentTarget.dataset.preventImmediateReopen = "false";
                                        return;
                                    }
                                    if (!containerRef.current) return;
                                    // if (!dimensionSwitcherContextMenuInteractionRef.current) return;
                                    if (!engineRef.current?.instance) {
                                        void dialog.showMessageBox({
                                            type: "error",
                                            title: "Error",
                                            message: `The 2D renderer engine is not ready yet.`,
                                            buttons: ["OK"],
                                            noLink: true,
                                        });
                                        return;
                                    }
                                    // dimensionSwitcherContextMenuInteractionRef.current.openContextMenu({ x: event.clientX, y: event.clientY });
                                }}
                                disabled
                            >
                                <img
                                    // TODO: This should change to Filter_Fill_16x.png when a biome filter is active.
                                    src="resource://images/ui/glyphs/Filter_16x.png"
                                    style={{ width: "16px", imageRendering: "pixelated" }}
                                    aria-hidden="true"
                                />
                            </button>
                            <button
                                type="button"
                                title="Overlays"
                                class="image-only-button"
                                onMouseDown={(event: TargetedMouseEvent<HTMLButtonElement>): void => {
                                    event.currentTarget.dataset.preventImmediateReopen = "false";
                                    if (!visibleOverlaysContextMenuInteractionRef.current) return;
                                    if (!visibleOverlaysContextMenuInteractionRef.current.isOpen) return;
                                    event.currentTarget.dataset.preventImmediateReopen = "true";
                                    visibleOverlaysContextMenuInteractionRef.current.setOpen(false);
                                }}
                                onClick={(event: TargetedMouseEvent<HTMLButtonElement>): void => {
                                    if (event.currentTarget.dataset.preventImmediateReopen === "true") {
                                        event.currentTarget.dataset.preventImmediateReopen = "false";
                                        return;
                                    }
                                    if (!containerRef.current) return;
                                    if (!visibleOverlaysContextMenuInteractionRef.current) return;
                                    if (!engineRef.current?.instance) {
                                        void dialog.showMessageBox({
                                            type: "error",
                                            title: "Error",
                                            message: `The 2D renderer engine is not ready yet.`,
                                            buttons: ["OK"],
                                            noLink: true,
                                        });
                                        return;
                                    }
                                    visibleOverlaysContextMenuInteractionRef.current.openContextMenu({ x: event.clientX, y: event.clientY });
                                }}
                            >
                                <img src="resource://images/ui/glyphs/Eye_16x.png" style={{ width: "16px", imageRendering: "pixelated" }} aria-hidden="true" />
                            </button>
                            <button
                                type="button"
                                title="2D Map Settings"
                                class="image-only-button"
                                onMouseDown={(event: TargetedMouseEvent<HTMLButtonElement>): void => {
                                    event.currentTarget.dataset.preventImmediateReopen = "false";
                                    if (!settingsContextMenuInteractionRef.current) return;
                                    if (!settingsContextMenuInteractionRef.current.isOpen) return;
                                    event.currentTarget.dataset.preventImmediateReopen = "true";
                                    settingsContextMenuInteractionRef.current.setOpen(false);
                                }}
                                onClick={(event: TargetedMouseEvent<HTMLButtonElement>): void => {
                                    if (event.currentTarget.dataset.preventImmediateReopen === "true") {
                                        event.currentTarget.dataset.preventImmediateReopen = "false";
                                        return;
                                    }
                                    if (!containerRef.current) return;
                                    if (!settingsContextMenuInteractionRef.current) return;
                                    if (!engineRef.current?.instance) {
                                        void dialog.showMessageBox({
                                            type: "error",
                                            title: "Error",
                                            message: `The 2D renderer engine is not ready yet.`,
                                            buttons: ["OK"],
                                            noLink: true,
                                        });
                                        return;
                                    }
                                    settingsContextMenuInteractionRef.current.openContextMenu({ x: event.clientX, y: event.clientY });
                                }}
                            >
                                <img
                                    src="resource://images/ui/glyphs/config_small_down1.png"
                                    style={{ width: "16px", imageRendering: "pixelated" }}
                                    aria-hidden="true"
                                />
                            </button>
                            <button
                                type="button"
                                title="Switch Layer"
                                class="image-only-button"
                                onMouseDown={(event: TargetedMouseEvent<HTMLButtonElement>): void => {
                                    event.currentTarget.dataset.preventImmediateReopen = "false";
                                    if (!layerContextMenuInteractionRef.current) return;
                                    if (!layerContextMenuInteractionRef.current.isOpen) return;
                                    event.currentTarget.dataset.preventImmediateReopen = "true";
                                    layerContextMenuInteractionRef.current.setOpen(false);
                                }}
                                onClick={(event: TargetedMouseEvent<HTMLButtonElement>): void => {
                                    if (event.currentTarget.dataset.preventImmediateReopen === "true") {
                                        event.currentTarget.dataset.preventImmediateReopen = "false";
                                        return;
                                    }
                                    if (!containerRef.current) return;
                                    if (!layerContextMenuInteractionRef.current) return;
                                    if (!engineRef.current?.instance) {
                                        void dialog.showMessageBox({
                                            type: "error",
                                            title: "Error",
                                            message: `The 2D renderer engine is not ready yet.`,
                                            buttons: ["OK"],
                                            noLink: true,
                                        });
                                        return;
                                    }
                                    layerContextMenuInteractionRef.current.openContextMenu({ x: event.clientX, y: event.clientY });
                                }}
                            >
                                <img
                                    src="resource://images/ui/glyphs/flat_plane_stack_v2.png"
                                    style={{ width: "16px", imageRendering: "pixelated" }}
                                    aria-hidden="true"
                                />
                            </button>
                            <button
                                type="button"
                                title="Switch Dimension"
                                class="image-only-button"
                                onMouseDown={(event: TargetedMouseEvent<HTMLButtonElement>): void => {
                                    event.currentTarget.dataset.preventImmediateReopen = "false";
                                    if (!dimensionSwitcherContextMenuInteractionRef.current) return;
                                    if (!dimensionSwitcherContextMenuInteractionRef.current.isOpen) return;
                                    event.currentTarget.dataset.preventImmediateReopen = "true";
                                    dimensionSwitcherContextMenuInteractionRef.current.setOpen(false);
                                }}
                                onClick={(event: TargetedMouseEvent<HTMLButtonElement>): void => {
                                    if (event.currentTarget.dataset.preventImmediateReopen === "true") {
                                        event.currentTarget.dataset.preventImmediateReopen = "false";
                                        return;
                                    }
                                    if (!containerRef.current) return;
                                    if (!dimensionSwitcherContextMenuInteractionRef.current) return;
                                    if (!engineRef.current?.instance) {
                                        void dialog.showMessageBox({
                                            type: "error",
                                            title: "Error",
                                            message: `The 2D renderer engine is not ready yet.`,
                                            buttons: ["OK"],
                                            noLink: true,
                                        });
                                        return;
                                    }
                                    dimensionSwitcherContextMenuInteractionRef.current.openContextMenu({ x: event.clientX, y: event.clientY });
                                }}
                            >
                                <img
                                    src="resource://images/ui/glyphs/realms_stories_pause_menu_icon.png"
                                    style={{ width: "16px", imageRendering: "pixelated" }}
                                    aria-hidden="true"
                                />
                            </button>
                        </div>
                        <div class="widget-overlay tabbed-selector float-right" style={{ float: "right" }}>
                            <button
                                type="button"
                                title="Zoom Out"
                                class="image-only-button"
                                onClick={(_event: TargetedMouseEvent<HTMLButtonElement>): void => {
                                    if (!containerRef.current) return;
                                    if (!engineRef.current?.instance) {
                                        void dialog.showMessageBox({
                                            type: "error",
                                            title: "Error",
                                            message: `The 2D renderer engine is not ready yet.`,
                                            buttons: ["OK"],
                                            noLink: true,
                                        });
                                        return;
                                    }
                                    const centerPosition: import("@canvas-tile-engine/core").Coords = engineRef.current.getCenterCoords();
                                    engineRef.current.instance?.zoomOut(1.5);
                                    engineRef.current.goCoords(centerPosition.x, centerPosition.y, 0);
                                }}
                            >
                                <img src="resource://images/ui/glyphs/zoom_out.png" style={{ width: "16px", imageRendering: "pixelated" }} aria-hidden="true" />
                            </button>
                            <button
                                type="button"
                                title="Reset Zoom"
                                class="image-only-button"
                                onClick={(_event: TargetedMouseEvent<HTMLButtonElement>): void => {
                                    if (!containerRef.current) return;
                                    if (!engineRef.current?.instance) {
                                        void dialog.showMessageBox({
                                            type: "error",
                                            title: "Error",
                                            message: `The 2D renderer engine is not ready yet.`,
                                            buttons: ["OK"],
                                            noLink: true,
                                        });
                                        return;
                                    }
                                    const centerPosition: import("@canvas-tile-engine/core").Coords = engineRef.current.getCenterCoords();
                                    engineRef.current.setScale(config.views.world.modeSettings["2D"].defaultMapScale);
                                    engineRef.current.goCoords(centerPosition.x, centerPosition.y, 0);
                                }}
                            >
                                <img
                                    src="resource://images/ui/glyphs/zoom_reset.png"
                                    style={{ width: "16px", imageRendering: "pixelated" }}
                                    aria-hidden="true"
                                />
                            </button>
                            <button
                                type="button"
                                title="Zoom In"
                                class="image-only-button"
                                onClick={(_event: TargetedMouseEvent<HTMLButtonElement>): void => {
                                    if (!containerRef.current) return;
                                    if (!engineRef.current?.instance) {
                                        void dialog.showMessageBox({
                                            type: "error",
                                            title: "Error",
                                            message: `The 2D renderer engine is not ready yet.`,
                                            buttons: ["OK"],
                                            noLink: true,
                                        });
                                        return;
                                    }
                                    const centerPosition: import("@canvas-tile-engine/core").Coords = engineRef.current.getCenterCoords();
                                    engineRef.current.instance?.zoomIn(1.5);
                                    engineRef.current.goCoords(centerPosition.x, centerPosition.y, 0);
                                }}
                            >
                                <img src="resource://images/ui/glyphs/zoom_in.png" style={{ width: "16px", imageRendering: "pixelated" }} aria-hidden="true" />
                            </button>
                        </div>
                        <div
                            class="widget-overlay tabbed-selector float-right"
                            style={{ float: "right" }}
                            hidden={props.readonly} // CAUTION: If another button in added here that isn't removed in read-only mode, this needs to be moved to the individual buttons.
                        >
                            <button
                                type="button"
                                title="Delete Chunks in Range"
                                class="image-only-button"
                                onClick={async (event: TargetedMouseEvent<HTMLButtonElement>): Promise<void> => {
                                    if (!containerRef.current) return;
                                    if (
                                        !props.tab.cachedDBKeys &&
                                        (typeof chunksDat !== "object" || ![0, "overworld"].includes(props.dataStorageObject.worldEditor2D.dimension))
                                    ) {
                                        return;
                                    }
                                    const hadCachedDBKeys: boolean = !!props.tab.cachedDBKeys;
                                    const hadChunksDat: boolean = typeof chunksDat === "object";
                                    // IDEA: Add a progress bar to the button, or maybe somewhere else.
                                    // IDEA: Add an option to make it so that the button isn't disabled while the chunks are being deleted.
                                    const elem: HTMLButtonElement = event.currentTarget;
                                    elem.disabled = true;
                                    let totalChunksDatEntriesDeleted = 0;
                                    try {
                                        // TODO: Add a new performance metric here.
                                        const chunksInDimension = new Set<`${number},${number}`>();
                                        const currentDimension =
                                            typeof props.dataStorageObject.worldEditor2D.dimension === "number" ?
                                                intToDimensionVectorDimension(props.dataStorageObject.worldEditor2D.dimension)
                                            :   props.dataStorageObject.worldEditor2D.dimension;
                                        if (props.tab.cachedDBKeys) {
                                            for (const key of props.tab.cachedDBKeys.Version) {
                                                try {
                                                    const { dimension, x, z } = getChunkKeyIndices(key);
                                                    if (dimension === currentDimension) chunksInDimension.add(`${x},${z}`);
                                                } catch {}
                                            }
                                            for (const key of props.tab.cachedDBKeys.LegacyVersion) {
                                                try {
                                                    const { dimension, x, z } = getChunkKeyIndices(key);
                                                    if (dimension === currentDimension) chunksInDimension.add(`${x},${z}`);
                                                } catch {}
                                            }
                                        }
                                        if (typeof chunksDat === "object" && currentDimension === "overworld") {
                                            for (let x = 0; x < 32; x++) {
                                                for (let z = 0; z < 32; z++) {
                                                    if (chunksDat.value.chunks.value.value[x]?.value[z]?.update_map.value.value.length !== 256) continue;
                                                    chunksInDimension.add(`${x},${z}`);
                                                }
                                            }
                                        }
                                        // TODO: Maybe this needs to check other content types too, in case the version or legacy version keys were manually deleted.
                                        if (chunksInDimension.size === 0) {
                                            void dialog.showMessageBox({
                                                type: "error",
                                                title: "Error",
                                                message: `No chunks with version or legacy version data in dimension ${currentDimension} were found.`,
                                                buttons: ["OK"],
                                                noLink: true,
                                            });
                                            return;
                                        }
                                        // IDEA: Add an option for specifying sub-chunk indices to clear only between certain sub-chunks.
                                        const locationRangeDialogResult: ShowLocationRangeInputDialogResult<"chunkX" | "chunkZ"> =
                                            await showLocationRangeInputDialog({
                                                options: ["chunkX", "chunkZ"],
                                                submitButtonText: "Delete Chunks",
                                            });
                                        if (locationRangeDialogResult.canceled) return;
                                        const t1: number = performance.now();
                                        // locationRangeDialogResult.data.from.chunkX
                                        // const chunkPromises: Promise<undefined[]>[] = [];
                                        const activeChunkDeletions: Promise<undefined[]>[] = [];
                                        let totalChunksDeleted = 0;
                                        let totalDBKeysDeleted = 0;
                                        const MAX_SIMULTANEOUS_CHUNK_DELETIONS: number = config.views.world.modeSettings["2D"].maxParallelChunkDeletions;
                                        for (const currentChunk of chunksInDimension) {
                                            const [x, z] = currentChunk.split(",").map(Number) as [x: number, z: number];
                                            if (x < locationRangeDialogResult.data.from.chunkX || x > locationRangeDialogResult.data.to.chunkX) continue;
                                            if (z < locationRangeDialogResult.data.from.chunkZ || z > locationRangeDialogResult.data.to.chunkZ) continue;
                                            if (hadCachedDBKeys && !props.tab.cachedDBKeys) {
                                                void dialog.showMessageBox({
                                                    type: "error",
                                                    title: "Error",
                                                    message: `The DB keys cache ${hadChunksDat && typeof chunksDat !== "object" ? "and chunks.dat were" : "was"} reloaded while trying to delete chunks.`,
                                                    buttons: ["OK"],
                                                    noLink: true,
                                                });
                                                return;
                                            }
                                            if (hadChunksDat && typeof chunksDat !== "object") {
                                                void dialog.showMessageBox({
                                                    type: "error",
                                                    title: "Error",
                                                    message: "chunks.dat was reloaded while trying to delete chunks.",
                                                    buttons: ["OK"],
                                                    noLink: true,
                                                });
                                                return;
                                            }
                                            function* getExistingChunkKeys(): Generator<[rawKey: Buffer, contentType: MCDBChunkLinkedContentType]> {
                                                if (!props.tab.cachedDBKeys) return;
                                                for (const contentType of MCDBChunkLinkedContentTypes) {
                                                    switch (contentType) {
                                                        case "AABBVolumes":
                                                        case "ActorDigestVersion":
                                                        case "BiomeState":
                                                        case "BlendingBiomeHeight":
                                                        case "BlendingData":
                                                        case "BlockEntity":
                                                        case "BorderBlocks":
                                                        case "Checksums":
                                                        case "ConversionData":
                                                        case "Data2D":
                                                        case "Data2DLegacy":
                                                        case "Data3D":
                                                        case "Digest":
                                                        case "Entity":
                                                        case "FinalizedState":
                                                        case "GeneratedPreCavesAndCliffsBlending":
                                                        case "GenerationSeed":
                                                        case "HardcodedSpawners":
                                                        case "LegacyBlockExtraData":
                                                        case "LegacyTerrain":
                                                        case "LegacyVersion":
                                                        case "MetaDataHash":
                                                        case "PendingTicks":
                                                        case "RandomTicks":
                                                        case "Version":
                                                        case "unknown0x70":
                                                        case "unknown0x71": {
                                                            const key: Buffer<ArrayBuffer> = generateChunkKeyFromIndices(
                                                                { x, z, dimension: currentDimension },
                                                                contentType
                                                            );
                                                            if (
                                                                props.tab.cachedDBKeys[contentType].some((existingKey: Buffer): boolean =>
                                                                    existingKey.equals(key)
                                                                )
                                                            ) {
                                                                yield [key, contentType];
                                                                if (!props.tab.cachedDBKeys) return;
                                                            }
                                                            break;
                                                        }
                                                        case "SubChunkPrefix": {
                                                            const key: Buffer<ArrayBuffer> = generateChunkKeyFromIndices(
                                                                { x, z, dimension: currentDimension },
                                                                contentType
                                                            );
                                                            for (const existingKey of props.tab.cachedDBKeys[contentType]) {
                                                                if (existingKey.subarray(0, key.length).equals(key)) {
                                                                    yield [existingKey, contentType];
                                                                    if (!props.tab.cachedDBKeys) return;
                                                                }
                                                            }
                                                            break;
                                                        }
                                                        case "JigsawStructureBlueprint": {
                                                            const key: Buffer<ArrayBuffer> = generateChunkKeyFromIndices(
                                                                { x, z, dimension: currentDimension },
                                                                contentType
                                                            ).subarray(0, 13);
                                                            for (const existingKey of props.tab.cachedDBKeys[contentType]) {
                                                                if (existingKey.subarray(0, key.length).equals(key)) {
                                                                    yield [existingKey, contentType];
                                                                    if (!props.tab.cachedDBKeys) return;
                                                                }
                                                            }
                                                            break;
                                                        }
                                                        // REVIEW: Make sure this works properly.
                                                        case "VersionEnchant":
                                                        case "VersionMarkInsert": {
                                                            const key: Buffer<ArrayBuffer> = generateChunkKeyFromIndices(
                                                                { x, z, dimension: currentDimension, dimensionVersion: 999 },
                                                                contentType
                                                            ).subarray(0, -2);
                                                            for (const existingKey of props.tab.cachedDBKeys[contentType]) {
                                                                if (existingKey.subarray(0, key.length).equals(key)) {
                                                                    yield [existingKey, contentType];
                                                                    if (!props.tab.cachedDBKeys) return;
                                                                }
                                                            }
                                                            break;
                                                        }
                                                        default:
                                                            throw new Error(`Missing handling for chunk key entry content type: ${contentType as string}`);
                                                    }
                                                }
                                            }
                                            const promises: Promise<undefined>[] = [];
                                            let chunkHadKeyDeleted = false;
                                            for (const [key, contentType] of getExistingChunkKeys()) {
                                                promises.push(
                                                    props.tab.db!.delete(key).then((success: boolean): undefined => {
                                                        if (!success) return;
                                                        if (!chunkHadKeyDeleted) {
                                                            chunkHadKeyDeleted = true;
                                                            totalChunksDeleted++;
                                                        }
                                                        totalDBKeysDeleted++;
                                                        props.tab.setLevelDBIsModified();
                                                        if (contentType === "Data3D" && data3dKeyCount) {
                                                            data3dKeySet.delete(key.toString("hex"));
                                                            data3dKeyCount = data3dKeySet.size;
                                                            cachedChunkColorData.get(x)?.delete(z);
                                                            delete cachedChunkImageBitmaps[x]?.[z];
                                                        } else if (contentType === "Data2D" && data2dKeyCount) {
                                                            data2dKeySet.delete(key.toString("hex"));
                                                            data2dKeyCount = data2dKeySet.size;
                                                            cachedChunkColorData.get(x)?.delete(z);
                                                            delete cachedChunkImageBitmaps[x]?.[z];
                                                        } else if (contentType === "Data2DLegacy" && data2dLegacyKeyCount) {
                                                            data2dLegacyKeySet.delete(key.toString("hex"));
                                                            data2dLegacyKeyCount = data2dLegacyKeySet.size;
                                                            cachedChunkColorData.get(x)?.delete(z);
                                                            delete cachedChunkImageBitmaps[x]?.[z];
                                                        } else if (contentType === "LegacyTerrain" && legacyTerrainKeyCount) {
                                                            legacyTerrainKeySet.delete(key.toString("hex"));
                                                            legacyTerrainKeyCount = legacyTerrainKeySet.size;
                                                            cachedChunkColorData.get(x)?.delete(z);
                                                            delete cachedChunkImageBitmaps[x]?.[z];
                                                        }
                                                        if (!props.tab.cachedDBKeys) return;
                                                        const keyIndex: number = props.tab.cachedDBKeys[contentType].findIndex((dbKey): boolean =>
                                                            dbKey.equals(key)
                                                        );
                                                        if (keyIndex === -1) return;
                                                        props.tab.cachedDBKeys[contentType].splice(keyIndex, 1);
                                                    })
                                                );
                                            }
                                            wipeChunkFromChunksDat: {
                                                if (!hadChunksDat || typeof chunksDat !== "object") break wipeChunkFromChunksDat;
                                                const chunkData = chunksDat.value.chunks.value.value[x]?.value[z];
                                                if (chunkData?.update_map.value.value.length !== 256) {
                                                    break wipeChunkFromChunksDat;
                                                }
                                                chunkData.block_ids.value.value.length = 0;
                                                chunkData.block_data.value.value.length = 0;
                                                chunkData.sky_light.value.value.length = 0;
                                                chunkData.block_light.value.value.length = 0;
                                                chunkData.update_map.value.value.length = 0;
                                                chunkData.extra_data.value.value.length = 0;
                                                totalChunksDatEntriesDeleted++;
                                                if (!chunkHadKeyDeleted) {
                                                    chunkHadKeyDeleted = true;
                                                    totalChunksDeleted++;
                                                }
                                            }
                                            activeChunkDeletions.push(Promise.all(promises));
                                            if (activeChunkDeletions.length >= MAX_SIMULTANEOUS_CHUNK_DELETIONS) {
                                                await Promise.all(activeChunkDeletions.splice(0, MAX_SIMULTANEOUS_CHUNK_DELETIONS));
                                            }
                                            // chunkPromises.push(Promise.all(promises));
                                        }
                                        await Promise.all(activeChunkDeletions);
                                        const t2: number = performance.now();
                                        console.debug(
                                            `Deleting chunks in range ${locationRangeDialogResult.data.from.chunkX} ${locationRangeDialogResult.data.from.chunkZ} to ${locationRangeDialogResult.data.to.chunkX} ${locationRangeDialogResult.data.to.chunkZ} took ${t2 - t1}ms.`
                                        ); // DEBUG
                                        // IDEA: Add an option to disable this dialog.
                                        void dialog.showMessageBox({
                                            type: "info",
                                            title: "Chunks Deleted",
                                            message: `Deleted ${totalChunksDeleted} chunk${totalChunksDeleted === 1 ? "" : "s"} in ${t2 - t1}ms from ${locationRangeDialogResult.data.from.chunkX} ${locationRangeDialogResult.data.from.chunkZ} to ${locationRangeDialogResult.data.to.chunkX} ${locationRangeDialogResult.data.to.chunkZ}.`,
                                            detail:
                                                totalChunksDatEntriesDeleted ?
                                                    totalDBKeysDeleted ?
                                                        `Deleted ${totalDBKeysDeleted} LevelDB entr${totalDBKeysDeleted === 1 ? "y" : "ies"} and ${totalChunksDatEntriesDeleted} chunks.dat entr${totalChunksDatEntriesDeleted === 1 ? "y" : "ies"}.`
                                                    :   `Deleted ${totalChunksDatEntriesDeleted} chunks.dat entr${totalChunksDatEntriesDeleted === 1 ? "y" : "ies"}.`
                                                :   `Deleted ${totalDBKeysDeleted} LevelDB entr${totalDBKeysDeleted === 1 ? "y" : "ies"}.`,
                                            buttons: ["OK"],
                                            noLink: true,
                                        });
                                    } catch (e) {
                                        reportError(e);
                                        void dialog.showMessageBox({
                                            type: "error",
                                            title: "Error",
                                            message: "An error occurred while deleting chunks.",
                                            detail: stringifyError(e),
                                            buttons: ["OK"],
                                            noLink: true,
                                        });
                                    } finally {
                                        try {
                                            elem.disabled = false;
                                        } catch (e) {
                                            reportError(e);
                                        }
                                        try {
                                            if (totalChunksDatEntriesDeleted && typeof chunksDat === "object") {
                                                await writeFile(
                                                    path.join(props.tab.tempPath ?? props.tab.path, "chunks.dat"),
                                                    entryContentTypeToFormatMap.ChunksDat.serialize(chunksDat)
                                                );
                                                props.tab.setFileAsModified("chunks.dat");
                                            }
                                        } catch (e) {
                                            console.error("Error while saving chunks.dat:", e);
                                        }
                                    }
                                }}
                            >
                                <img
                                    src="resource://images/ui/glyphs/delete.png"
                                    style={{ width: "12px", margin: "2px", imageRendering: "pixelated" }}
                                    aria-hidden="true"
                                />
                            </button>
                        </div>
                        <div class="widget-overlay tabbed-selector float-right" style={{ float: "right" }}>
                            <button
                                type="button"
                                title="Go to Random Chunk With Biome Data"
                                class="image-only-button"
                                onClick={(_event: TargetedMouseEvent<HTMLButtonElement>): void => {
                                    // IDEA: Add a version of this that only searching the Version and LegacyVersion keys instead and is Go to Random Chunk With Data.
                                    if (!containerRef.current) return;
                                    if (!props.tab.cachedDBKeys) return;
                                    if (!engineRef.current?.instance) {
                                        void dialog.showMessageBox({
                                            type: "error",
                                            title: "Error",
                                            message: `The 2D renderer engine is not ready yet.`,
                                            buttons: ["OK"],
                                            noLink: true,
                                        });
                                        return;
                                    }
                                    const t1: number = performance.now();
                                    const chunksInDimension = new Set<`${number},${number}`>();
                                    const currentDimension =
                                        typeof props.dataStorageObject.worldEditor2D.dimension === "number" ?
                                            intToDimensionVectorDimension(props.dataStorageObject.worldEditor2D.dimension)
                                        :   props.dataStorageObject.worldEditor2D.dimension;
                                    for (const key of props.tab.cachedDBKeys.Data3D) {
                                        try {
                                            const { dimension, x, z } = getChunkKeyIndices(key);
                                            if (dimension === currentDimension) chunksInDimension.add(`${x},${z}`);
                                        } catch {}
                                    }
                                    for (const key of props.tab.cachedDBKeys.Data2D) {
                                        try {
                                            const { dimension, x, z } = getChunkKeyIndices(key);
                                            if (dimension === currentDimension) chunksInDimension.add(`${x},${z}`);
                                        } catch {}
                                    }
                                    for (const key of props.tab.cachedDBKeys.Data2DLegacy) {
                                        try {
                                            const { dimension, x, z } = getChunkKeyIndices(key);
                                            if (dimension === currentDimension) chunksInDimension.add(`${x},${z}`);
                                        } catch {}
                                    }
                                    for (const key of props.tab.cachedDBKeys.LegacyTerrain) {
                                        try {
                                            const { dimension, x, z } = getChunkKeyIndices(key);
                                            if (dimension === currentDimension) chunksInDimension.add(`${x},${z}`);
                                        } catch {}
                                    }
                                    if (chunksInDimension.size === 0) {
                                        void dialog.showMessageBox({
                                            type: "error",
                                            title: "Error",
                                            message: `No chunks with biome data in dimension ${currentDimension} were found.`,
                                            buttons: ["OK"],
                                            noLink: true,
                                        });
                                        return;
                                    }
                                    const chunkIndex: number = Math.floor(Math.random() * chunksInDimension.size);
                                    let chunk: VectorXZ | undefined;
                                    {
                                        let currentSetIndex: number = 0;
                                        for (const currentChunk of chunksInDimension) {
                                            if (currentSetIndex++ !== chunkIndex) continue;
                                            const [x, z] = currentChunk.split(",").map(Number) as [x: number, z: number];
                                            chunk = { x, z };
                                            break;
                                        }
                                    }
                                    if (!chunk) {
                                        void dialog.showMessageBox({
                                            type: "error",
                                            title: "Error",
                                            message: `Failed to get the random chunk at index ${chunkIndex} from the set of chunks in this dimension with biome data.`,
                                            buttons: ["OK"],
                                            noLink: true,
                                        });
                                        return;
                                    }
                                    engineRef.current.instance?.goCoords(
                                        chunk.x + 0.5,
                                        chunk.z + 0.5,
                                        config.views.world.modeSettings["2D"].mapGoToPositionAnimationDuration
                                    );
                                    const t2: number = performance.now();
                                    console.debug(`Go to Random Chunk With Biome Data took ${t2 - t1}ms.`); // DEBUG
                                }}
                            >
                                <img
                                    src="resource://images/ui/glyphs/random_dice.png"
                                    style={{ width: "16px", imageRendering: "pixelated" }}
                                    aria-hidden="true"
                                />
                            </button>
                            {/* IDEA: Add a way to specify chunk coordinates instead of block coordinates in the teleport menu, maybe with a dropdown to select between chunk and block coordinates, and when changing it, maybe it adjusts the existing coordinate values to match the change. */}
                            <button
                                type="button"
                                title="Teleport"
                                class="image-only-button"
                                onClick={async (_event: TargetedMouseEvent<HTMLButtonElement>): Promise<void> => {
                                    if (!containerRef.current) return;
                                    if (!engineRef.current?.instance) {
                                        void dialog.showMessageBox({
                                            type: "error",
                                            title: "Error",
                                            message: `The 2D renderer engine is not ready yet.`,
                                            buttons: ["OK"],
                                            noLink: true,
                                        });
                                        return;
                                    }
                                    const locationDialogResult: ShowLocationInputDialogResult<"x" | "z"> = await showLocationInputDialog({
                                        options: ["x", "z"],
                                        submitButtonText: "Teleport",
                                    });
                                    if (locationDialogResult.canceled) return;
                                    engineRef.current.instance?.goCoords(
                                        locationDialogResult.data.x / 16,
                                        locationDialogResult.data.z / 16,
                                        config.views.world.modeSettings["2D"].mapGoToPositionAnimationDuration
                                    );
                                }}
                            >
                                <img
                                    src="resource://images/ui/glyphs/ender_pearl.png"
                                    style={{ width: "16px", imageRendering: "pixelated" }}
                                    aria-hidden="true"
                                />
                            </button>
                            <button
                                type="button"
                                title="Go to Spawn"
                                class="image-only-button"
                                onClick={async (event: TargetedMouseEvent<HTMLButtonElement>): Promise<void> => {
                                    if (!containerRef.current) return;
                                    if (worldSpawn === undefined) {
                                        await loadNeededDataFromLevelDat();
                                        if (levelDatLoaded === "error") {
                                            void dialog.showMessageBox({
                                                type: "error",
                                                title: "Error",
                                                message: "An error occurred while loading the needed data from level.dat.",
                                                buttons: ["OK"],
                                                noLink: true,
                                            });
                                            return;
                                        }
                                    }
                                    if (worldSpawn === undefined) {
                                        void dialog.showMessageBox({
                                            type: "error",
                                            title: "Error",
                                            message: "Something went wrong while finding the world spawn.",
                                            buttons: ["OK"],
                                            noLink: true,
                                        });
                                        return;
                                    }
                                    if (worldSpawn === null) {
                                        void dialog.showMessageBox({
                                            type: "error",
                                            title: "Error",
                                            message: "The world spawn could not be found.",
                                            buttons: ["OK"],
                                            noLink: true,
                                        });
                                        event.currentTarget.disabled = true;
                                        return;
                                    }
                                    if (!engineRef.current?.instance) {
                                        void dialog.showMessageBox({
                                            type: "error",
                                            title: "Error",
                                            message: `The 2D renderer engine is not ready yet.`,
                                            buttons: ["OK"],
                                            noLink: true,
                                        });
                                        return;
                                    }
                                    props.dataStorageObject.worldEditor2D.dimension = worldSpawn.dimension;
                                    reloadMap(false, "renderFrame");
                                    engineRef.current.instance?.goCoords(
                                        worldSpawn.x / 16,
                                        worldSpawn.z / 16,
                                        config.views.world.modeSettings["2D"].mapGoToPositionAnimationDuration
                                    );
                                    // worldEditor2DAddMarkerMenu_setAnchorPoint({ x: event.clientX, y: event.clientY });
                                    // worldEditor2DAddMarkerMenu_setOpen(true);
                                }}
                            >
                                <img
                                    src="resource://images/ui/glyphs/compass_item.png"
                                    style={{ width: "16px", imageRendering: "pixelated" }}
                                    aria-hidden="true"
                                />
                            </button>
                        </div>
                    </>,
                    widgetID,
                    -1
                );
            }
        }
        {
            let lastMapPositionDetails2: ComparisonMapPositionDetails | undefined;
            // let lastFps: number = Math.round(currentFpsRaw.get());
            function fpsLoop(): void {
                if (!containerRef.current) return;

                // const newFps: number = Math.round(currentFpsRaw.get());
                // if (lastFps === newFps) engineRef.current?.render();
                // else lastFps = newFps;

                function areMapPositionDetailsDifferent(a: ComparisonMapPositionDetails, b: ComparisonMapPositionDetails): boolean {
                    if (a.coords.x !== b.coords.x || a.coords.y !== b.coords.y) return true;
                    if (a.scale !== b.scale) return true;
                    if (a.size.width !== b.size.width || a.size.height !== b.size.height) return true;
                    return false;
                }

                if (engineRef.current) {
                    const config = engineRef.current.getConfig();
                    const coords = engineRef.current.getCenterCoords();
                    if (
                        !lastMapPositionDetails2 ||
                        !areMapPositionDetailsDifferent(lastMapPositionDetails2, { coords, scale: config.scale, size: config.size })
                    ) {
                        engineRef.current?.render();
                    }
                    lastMapPositionDetails2 = { coords, scale: config.scale, size: config.size };
                }

                requestAnimationFrame(fpsLoop);
            }
            fpsLoop();
        }
        const chunkLoadInterval: number = setInterval((): void => {
            // Wait for the level.dat to finish attempting to load before loading chunk data.
            if (isOldWorld === undefined && levelDatLoaded === "loading") return;
            if (chunksDat === "loading") return;
            if (!engineRef.current) return;
            if (!engineRef.current.instance?.canvas) return;

            const coords = engineRef.current.getCenterCoords();
            const config = engineRef.current.getConfig();
            const size = { width: engineRef.current.instance.canvas.width, height: engineRef.current.instance.canvas.height };
            const bounds: { min: Vector2; max: Vector2 } = {
                min: { x: coords.x + 0.5 - size.width / config.scale / 2, y: coords.y + 0.5 - size.height / config.scale / 2 },
                max: { x: coords.x + 0.5 + size.width / config.scale / 2, y: coords.y + 0.5 + size.height / config.scale / 2 },
            };
            void loadChunksInBounds(bounds);
        }, 4 /* TODO: Add a config option for this. */);
        return (): void => {
            stopCurrentInteraction?.();
            clearInterval(chunkLoadInterval);
            if (props.overlayBarRegistry) {
                props.overlayBarRegistry.unregisterWidget(widgetID);
            }
        };
    });
    // const [worldEditor2DCanvasContextMenu_isOpen, worldEditor2DCanvasContextMenu_setOpen] = useState(false);
    // const [worldEditor2DCanvasContextMenu_anchorPoint, worldEditor2DCanvasContextMenu_setAnchorPoint] = useState({ x: 0, y: 0 });
    // function onCanvasRightClick(event: TargetedMouseEvent<HTMLCanvasElement>): void {
    //     event.preventDefault();
    //     event.stopPropagation();
    //     const clickPosition: { x: number; y: number } = {
    //         x: event.clientX,
    //         y: event.clientY,
    //     };
    //     // console.log(clickPosition);

    //     worldEditor2DCanvasContextMenu_setAnchorPoint({ x: event.clientX, y: event.clientY });
    //     worldEditor2DCanvasContextMenu_setOpen(true);
    // }
    const engineRef: RefObject<EngineHandle> = useRef<EngineHandle>(null);
    interface ContentsInteraction {
        rerenderContents(): void;
    }
    const contentsInteractionRef: RefObject<ContentsInteraction> = useRef<ContentsInteraction>(null);
    let lastMapDrawCall: number = 0;
    type CachedChunkColorData = Map<
        number,
        Map<
            number,
            | { imageData: ImageData /* Uint8Array */; biomeData: Int32Array; heightMap?: Uint16Array; heightRange?: [min: number, max: number] | null }
            | "loading"
            | "has_data"
            | "no_data"
            | "error"
        >
    >;
    let cachedChunkColorData: CachedChunkColorData = new Map();
    interface CachedChunkImageBitmaps {
        [zoom: number]: {
            fallback_error_chunk_image: ImageBitmap | "loading";
            // loading_chunk_image: ImageBitmap | "loading" | "waiting_for_image" | "no_data" | "error";
            // no_data_chunk_image: ImageBitmap | "loading" | "waiting_for_image" | "no_data" | "error";
            [x: number]: {
                [y: number]: ImageBitmap | "loading" | "no_data" | "error";
            };
        };
    }
    let cachedChunkImageBitmaps: CachedChunkImageBitmaps = {};
    let chunkColorDataIsLoadingWithNoParallelization: boolean = false;
    const currentParallelLoadingChunks = new Set<`${number},${number}`>();
    let chunkImageBitmapIsLoadingWithNoParallelization: boolean = false;
    let currentParallelLoadingImageBitmaps: { [zoom: number]: `${number},${number}`[] } = {};
    let mapReset: boolean = false;
    let levelChunkMetaDataDictionary: NBTSchemas.NBTSchemaTypes.LevelChunkMetaDataDictionary | "loading" | "no_data" | "error" | undefined;
    let dimensionNameIdTable: NBTSchemas.NBTSchemaTypes.DimensionNameIdTable | "loading" | "no_data" | "error" | undefined;
    let biomeIdsTable: NBTSchemas.NBTSchemaTypes.BiomeIdsTable | "loading" | "no_data" | "error" | undefined;
    let portalRecords: NBTSchemas.NBTSchemaTypes.Portals | "loading" | "no_data" | "error" | undefined;
    let playerDataEntries: Extract<WorldEditor2DMapImageItem["meta"], { type: "player" }>[] | "loading" | "no_data" | "error" | undefined;
    interface ComparisonMapPositionDetails {
        coords: import("@canvas-tile-engine/core").Coords;
        scale: number;
        size: { width: number; height: number };
    }
    let lastMapPositionDetails: ComparisonMapPositionDetails | undefined;
    // console.log(() => ({ engineRef.current, lastMapDrawCall, cachedChunkColorData, cachedChunkImageBitmaps }));

    async function loadLevelChunkMetaDataDictionary(): Promise<void> {
        if (biomeIdsTable === "loading") return;
        if (!props.tab.db) {
            levelChunkMetaDataDictionary = "error";
            return;
        }
        levelChunkMetaDataDictionary = "loading";
        if (!props.tab.db.isOpen()) {
            if (!props.tab.awaitDBOpen) {
                levelChunkMetaDataDictionary = "error";
                return;
            }
            await props.tab.awaitDBOpen;
        }
        if (!props.tab.db.isOpen()) {
            levelChunkMetaDataDictionary = "error";
            return;
        }

        try {
            const rawMetaDataDictionary: Buffer | null = await props.tab.db.get("LevelChunkMetaDataDictionary");
            if (!rawMetaDataDictionary) {
                levelChunkMetaDataDictionary = "no_data";
                return;
            }
            const metaDataDictionary: NBTSchemas.NBTSchemaTypes.LevelChunkMetaDataDictionary =
                await entryContentTypeToFormatMap.LevelChunkMetaDataDictionary.parse(rawMetaDataDictionary);
            levelChunkMetaDataDictionary = metaDataDictionary;
        } catch (e) {
            levelChunkMetaDataDictionary = "error";
            console.error("Error loading level chunk meta data dictionary:", e);
        }
    }
    async function loadDimensionNameIdTable(): Promise<void> {
        if (biomeIdsTable === "loading") return;
        if (!props.tab.db) {
            dimensionNameIdTable = "error";
            return;
        }
        dimensionNameIdTable = "loading";
        if (!props.tab.db.isOpen()) {
            if (!props.tab.awaitDBOpen) {
                dimensionNameIdTable = "error";
                return;
            }
            await props.tab.awaitDBOpen;
        }
        if (!props.tab.db.isOpen()) {
            dimensionNameIdTable = "error";
            return;
        }

        try {
            const rawDimensionNameIdTable: Buffer | null = await props.tab.db.get("DimensionNameIdTable");
            if (!rawDimensionNameIdTable) {
                dimensionNameIdTable = "no_data";
                return;
            }
            const parsedDimensionNameIdTable: NBTSchemas.NBTSchemaTypes.DimensionNameIdTable & NBT.NBT = (await NBT.parse(rawDimensionNameIdTable, "little"))
                .parsed as NBTSchemas.NBTSchemaTypes.DimensionNameIdTable & NBT.NBT;
            dimensionNameIdTable = parsedDimensionNameIdTable;
        } catch (e) {
            dimensionNameIdTable = "error";
            console.error("Error loading dimension name ID table:", e);
        }
    }
    async function loadBiomeIdsTable(): Promise<void> {
        if (biomeIdsTable === "loading") return;
        if (!props.tab.db) {
            biomeIdsTable = "error";
            return;
        }
        biomeIdsTable = "loading";
        if (!props.tab.db.isOpen()) {
            if (!props.tab.awaitDBOpen) {
                biomeIdsTable = "error";
                return;
            }
            await props.tab.awaitDBOpen;
        }
        if (biomeIdsTable !== "loading") return;
        if (!props.tab.db.isOpen()) {
            biomeIdsTable = "error";
            return;
        }

        try {
            const rawBiomeIdsTable: Buffer | null = await props.tab.db.get("BiomeIdsTable");
            if (biomeIdsTable !== "loading") return;
            if (!rawBiomeIdsTable) {
                biomeIdsTable = "no_data";
                return;
            }
            const parsedBiomeIdsTable: NBTSchemas.NBTSchemaTypes.BiomeIdsTable & NBT.NBT = (await NBT.parse(rawBiomeIdsTable, "little"))
                .parsed as NBTSchemas.NBTSchemaTypes.BiomeIdsTable & NBT.NBT;
            if (biomeIdsTable !== "loading") return;
            biomeIdsTable = parsedBiomeIdsTable;
        } catch (e) {
            biomeIdsTable = "error";
            console.error("Error loading biome IDs table:", e);
        }
    }
    async function loadPortalRecords(): Promise<void> {
        if (portalRecords === "loading") return;
        if (!props.tab.db) {
            portalRecords = "error";
            return;
        }
        portalRecords = "loading";
        if (!props.tab.db.isOpen()) {
            if (!props.tab.awaitDBOpen) {
                portalRecords = "error";
                return;
            }
            await props.tab.awaitDBOpen;
        }
        if (portalRecords !== "loading") return;
        if (!props.tab.db.isOpen()) {
            portalRecords = "error";
            return;
        }

        try {
            const rawPortalRecords: Buffer | null = await props.tab.db.get("portals");
            if (portalRecords !== "loading") return;
            if (!rawPortalRecords) {
                portalRecords = "no_data";
                return;
            }
            const parsedPortalRecords = (await NBT.parse(rawPortalRecords, "little")).parsed as NBTSchemas.NBTSchemaTypes.Portals & Pick<NBT.NBT, "name">;
            if (portalRecords !== "loading") return;
            portalRecords = parsedPortalRecords;
        } catch (e) {
            portalRecords = "error";
            console.error("Error loading portal records:", e);
        }
    }
    // IDEA: Maybe make this render players as they are loaded, since it can take a while to display the players. Or maybe make it display player key types as they are loaded.
    // OPTIMIZE: Maybe cache these in a way where they persist across tab switches. Maybe portal records too.
    // OPTIMIZE: Add handling to do this in a way like how async mode works on many left sidebar tabs, where it only loads the needed data and then discards the rest, so that if there are A LOT of players, it won't use up much memory.
    // OPTIMIZE (Add AbortSignal): Add an AbortSignal here.
    // FIXME: This does not run when on a LevelDB tab instead of a world tab.
    async function loadPlayerDataEntries(): Promise<void> {
        if (playerDataEntries === "loading") return;
        playerDataEntries = "loading";
        if (props.tab.db && !props.tab.db.isOpen()) {
            await props.tab.awaitDBOpen;
        }
        if (playerDataEntries !== "loading") return;

        const entries: Extract<WorldEditor2DMapImageItem["meta"], { type: "player" }>[] = [];
        const errors: { message: string; error: unknown }[] = [];

        try {
            if (!props.tab.cachedDBKeys) await props.tab.awaitCachedDBKeys;
        } catch (e) {
            if (playerDataEntries !== "loading") return;
            playerDataEntries = "error";
            console.error("Error loading player data:", e);
        }
        if (playerDataEntries !== "loading") return;

        try {
            if (existsSync(path.join(props.tab.tempPath ?? props.tab.path, "player.dat"))) {
                try {
                    entries.push({
                        type: "player",
                        playerType: "PlayerDat",
                        serverValue: entryContentTypeToFormatMap.PlayerDat.parse(await readFile(path.join(props.tab.tempPath ?? props.tab.path, "player.dat"))),
                        // name: , // TODO
                    });
                    if (playerDataEntries !== "loading") return;
                } catch (e) {
                    if (playerDataEntries !== "loading") return;
                    errors.push({ message: `Error loading player.dat data for player: player.dat`, error: e });
                }
            }
        } catch (e) {
            if (playerDataEntries !== "loading") return;
            console.error("Error checking for player.dat file:", e);
        }

        try {
            if (
                existsSync(path.join(props.tab.tempPath ?? props.tab.path, "players")) &&
                (await stat(path.join(props.tab.tempPath ?? props.tab.path, "players"))).isDirectory()
            ) {
                if (playerDataEntries !== "loading") return;
                for (const file of await readdir(path.join(props.tab.tempPath ?? props.tab.path, "players"), { withFileTypes: true })) {
                    if (playerDataEntries !== "loading") return;
                    if (!file.isFile()) continue;
                    if (!/^-?[0-9]+\.dat$/.test(file.name)) continue;
                    try {
                        entries.push({
                            type: "player",
                            playerType: "LANPlayerDat",
                            rakNetId: BigInt(file.name.slice(0, -4)),
                            serverValue: entryContentTypeToFormatMap.LANPlayerDat.parse(
                                await readFile(path.join(props.tab.tempPath ?? props.tab.path, "players", file.name))
                            ),
                            // name: , // TODO
                        });
                        if (playerDataEntries !== "loading") return;
                    } catch (e) {
                        if (playerDataEntries !== "loading") return;
                        errors.push({ message: `Error loading players/<PlayerID>.dat data for player: players/${file.name}`, error: e });
                    }
                }
            }
            if (playerDataEntries !== "loading") return;
        } catch (e) {
            if (playerDataEntries !== "loading") return;
            errors.push({ message: "Error loading players/<PlayerID>.dat player data", error: e });
        }

        if (levelDatLoaded === true && levelDatPlayer) {
            try {
                entries.push({
                    type: "player",
                    playerType: "LevelDatPlayer",
                    serverValue: levelDatPlayer,
                    // name: , // TODO
                });
            } catch (e) {
                errors.push({ message: "Error loading level.dat player data", error: e });
            }
        }

        // TODO: Implement LegacyConsolePlayer.

        if (props.tab.db && props.tab.cachedDBKeys && props.tab.db.isOpen() && !("corruptedDBError" in props.tab)) {
            for (const player of props.tab.cachedDBKeys.LegacyConsolePlayer) {
                // BUG: This currently does not work for non-host players from certain older versions due to the keys using the same format as PlayerClient and because a thing to differentiate them from PlayerClient entries has not been implemented yet.
                try {
                    const rawPlayerData: Buffer | null = await props.tab.db.get(player);
                    if (playerDataEntries !== "loading") return;
                    if (!rawPlayerData) continue;
                    const parsedPlayerData = (await NBT.parse(rawPlayerData, "little"))
                        .parsed; /* as NBTSchemas.NBTSchemaTypes.LegacyConsolePlayer & Pick<NBT.NBT, "name"> */ /* TEMP: Uncomment this as statement once the LegacyConsolePlayer NBT schema is added. */
                    if (playerDataEntries !== "loading") return;
                    // const stringKey: string = player.toString("utf-8");
                    entries.push({
                        type: "player",
                        playerType: "LegacyConsolePlayer",
                        serverValue: parsedPlayerData,
                        serverKey: player,
                        // name: , // TODO
                    });
                } catch (e) {
                    if (playerDataEntries !== "loading") return;
                    errors.push({ message: `Error loading player server data for player: ${getKeyDisplayName(player)}`, error: e });
                }
            }

            const dynamicProperties: NBT.NBT | undefined = await props.tab.db
                ?.get("DynamicProperties")
                .then((data: Buffer | null): Promise<NBT.NBT> | undefined =>
                    data ? NBT.parse(data).then((data: { parsed: NBT.NBT; type: NBT.NBTFormat; metadata: NBT.Metadata }): NBT.NBT => data.parsed) : undefined
                )
                .catch((e: unknown): undefined => (console.error(e), undefined));
            if (playerDataEntries !== "loading") return;
            interface ClientEntry {
                clientValue: NBTSchemas.NBTSchemaTypes.PlayerClient;
                clientKey: Buffer;
            }
            // OPTIMIZE: Make this use a server to client key map instead.
            const clientEntries: ClientEntry[] = [];
            for (const playerClient of props.tab.cachedDBKeys.PlayerClient) {
                try {
                    const rawPlayerClientData: Buffer | null = await props.tab.db.get(playerClient);
                    if (playerDataEntries !== "loading") return;
                    if (!rawPlayerClientData) continue;
                    const parsedPlayerClientData = (await NBT.parse(rawPlayerClientData, "little")).parsed as
                        | (NBTSchemas.NBTSchemaTypes.PlayerClient & Pick<NBT.NBT, "name">)
                        | ({
                              // TEMP: This is a placeholder for the non-yet-added LegacyPlayer NBT schema and content type.
                              type: "compound";
                              value: { ServerId?: never; [key: string]: NBT.Tags[NBT.TagType] };
                          } & Pick<NBT.NBT, "name">); // TEMP: This second type is only here because currently the key categorizer cannot differentiate between LegacyPlayer and PlayerClient keys.
                    if (playerDataEntries !== "loading") return;
                    if (parsedPlayerClientData.value.ServerId /* TEMP */) {
                        clientEntries.push({
                            clientValue: parsedPlayerClientData as NBTSchemas.NBTSchemaTypes.PlayerClient & Pick<NBT.NBT, "name"> /* TEMP */,
                            clientKey: playerClient,
                        });
                    } else /* TEMP */ {
                        entries.push({
                            type: "player",
                            playerType: "LegacyPlayer",
                            serverValue: parsedPlayerClientData,
                            serverKey: playerClient,
                            // name:
                            //     dynamicProperties && parsedPlayerClientData.value.UniqueID?.type === "long" ?
                            //         getPlayerNameFromUUIDSync(dynamicProperties, toLong(parsedPlayerClientData.value.UniqueID.value))
                            //     :   null, // TODO
                        });
                    }
                } catch (e) {
                    if (playerDataEntries !== "loading") return;
                    errors.push({ message: `Error loading player client data for player: ${getKeyDisplayName(playerClient)}`, error: e });
                }
            }
            for (const player of props.tab.cachedDBKeys.Player) {
                // BUG: This currently does not work for non-host players from certain older versions due to the keys using the same format as PlayerClient and because a thing to differentiate them from PlayerClient entries has not been implemented yet.
                try {
                    const rawPlayerData: Buffer | null = await props.tab.db.get(player);
                    if (playerDataEntries !== "loading") return;
                    if (!rawPlayerData) continue;
                    const parsedPlayerData = (await NBT.parse(rawPlayerData, "little")).parsed as NBTSchemas.NBTSchemaTypes.Player & Pick<NBT.NBT, "name">;
                    if (playerDataEntries !== "loading") return;
                    const stringKey: string = player.toString("utf-8");
                    const correspondingClientEntries: ClientEntry[] | null =
                        stringKey !== "~local_player" && stringKey !== "~local_player.Editor" ?
                            clientEntries.filter((clientEntry: ClientEntry): boolean => clientEntry.clientValue.value.ServerId?.value === stringKey)
                        :   null;
                    entries.push({
                        type: "player",
                        playerType: "PlayerServer",
                        serverValue: parsedPlayerData,
                        serverKey: player,
                        clientValues:
                            correspondingClientEntries?.map((clientEntry: ClientEntry): NBTSchemas.NBTSchemaTypes.PlayerClient => clientEntry.clientValue) ??
                            null,
                        clientKeys: correspondingClientEntries?.map((clientEntry: ClientEntry): Buffer => clientEntry.clientKey) ?? null,
                        name:
                            dynamicProperties && parsedPlayerData.value.UniqueID?.type === "long" ?
                                getPlayerNameFromUUIDSync(dynamicProperties, toLong(parsedPlayerData.value.UniqueID.value))
                            :   null,
                        specialPlayerKeyType: stringKey === "~local_player" || stringKey === "~local_player.Editor" ? stringKey : null,
                    });
                } catch (e) {
                    if (playerDataEntries !== "loading") return;
                    errors.push({ message: `Error loading player server data for player: ${getKeyDisplayName(player)}`, error: e });
                }
            }
        }

        const LOCAL_PLAYER_KEY_BUFFER: Buffer<ArrayBuffer> = Buffer.from("~local_player", "utf-8");

        // Check for older entries that have newer entry types for the same player.
        // OPTIMIZE
        entryLoop: for (const entry of entries) {
            switch (entry.playerType) {
                case "PlayerDat":
                    for (const entry2 of entries) {
                        switch (entry2.playerType) {
                            case "PlayerDat":
                            case "LANPlayerDat":
                                continue;
                            case "LevelDatPlayer":
                                entry.newerDataAvailableForPlayer = true;
                                continue entryLoop;
                            case "LegacyConsolePlayer":
                                continue;
                            case "LegacyPlayer":
                            case "PlayerServer":
                                if (entry2.serverKey.equals(LOCAL_PLAYER_KEY_BUFFER)) {
                                    entry.newerDataAvailableForPlayer = true;
                                    continue entryLoop;
                                }
                                continue;
                            default:
                                continue;
                        }
                    }
                    continue;
                case "LANPlayerDat":
                    // TEST: See if this is not upgraded when the world is upgraded or when the same player joins on the newer version the IDs do not match.
                    // REVIEW: If this is not upgraded when the world is upgraded or when the same player joins on the newer version the IDs do not match, maybe this should show as newer data available if any newer data is available, or maybe it should use the icon_steve_lan.png icon.
                    // TODO
                    continue;
                case "LevelDatPlayer":
                    for (const entry2 of entries) {
                        switch (entry2.playerType) {
                            case "PlayerDat":
                            case "LANPlayerDat":
                            case "LevelDatPlayer":
                            case "LegacyConsolePlayer":
                                continue;
                            case "LegacyPlayer":
                            case "PlayerServer":
                                if (entry2.serverKey.equals(LOCAL_PLAYER_KEY_BUFFER)) {
                                    entry.newerDataAvailableForPlayer = true;
                                    continue entryLoop;
                                }
                                continue;
                            default:
                                continue;
                        }
                    }
                    continue;
                case "LegacyConsolePlayer": {
                    const UUID: bigint | null = entry.serverValue.value.UniqueID?.type === "long" ? toLong(entry.serverValue.value.UniqueID.value) : null;
                    if (UUID === null) continue;
                    for (const entry2 of entries) {
                        switch (entry2.playerType) {
                            case "PlayerDat":
                            case "LANPlayerDat":
                            case "LevelDatPlayer":
                            case "LegacyConsolePlayer":
                                continue;
                            case "LegacyPlayer":
                            case "PlayerServer":
                                if (entry2.serverValue.value.UniqueID?.type !== "long") continue;
                                if (toLong(entry2.serverValue.value.UniqueID.value) === UUID) {
                                    entry.newerDataAvailableForPlayer = true;
                                    continue entryLoop;
                                }
                                continue;
                            default:
                                continue;
                        }
                    }
                    continue;
                }
                case "LegacyPlayer": {
                    const UUID: bigint | null = entry.serverValue.value.UniqueID?.type === "long" ? toLong(entry.serverValue.value.UniqueID.value) : null;
                    if (UUID === null) continue;
                    for (const entry2 of entries) {
                        switch (entry2.playerType) {
                            case "PlayerDat":
                            case "LANPlayerDat":
                            case "LevelDatPlayer":
                            case "LegacyConsolePlayer":
                            case "LegacyPlayer":
                                continue;
                            case "PlayerServer":
                                if (entry2.serverValue.value.UniqueID?.type !== "long") continue;
                                if (toLong(entry2.serverValue.value.UniqueID.value) === UUID) {
                                    entry.newerDataAvailableForPlayer = true;
                                    continue entryLoop;
                                }
                                continue;
                            default:
                                continue;
                        }
                    }
                    continue;
                }
                case "PlayerServer":
                default:
                    continue;
            }
        }

        if (errors.length > 0) {
            console.error("Some errors occurred while loading player data:", errors);
        }

        // console.debug(entries); // DEBUG: Add a config option for this for debugging, or maybe a second kind of config.
        playerDataEntries = entries;
    }
    void loadLevelChunkMetaDataDictionary();
    void loadDimensionNameIdTable();
    void loadBiomeIdsTable();
    void loadPortalRecords();
    const integrationsWithOverlays: readonly IntegrationWithOverlays[] = Object.values(integrations as Record<string, Integration>).filter(
        (integration: Integration): integration is IntegrationWithOverlays => !!integration.worldEditor2D?.overlays?.length
    );
    const detectedIntegrationsWithOverlays = new Map<string, IntegrationWithOverlays | "loading" | "no_data" | "error" | "not_loading">();
    let integrationDetectionStatus: "loaded" | "loading" | "error" | "not_loading" = "not_loading";
    const integrationOverlays: ReadonlyMap<IntegrationWorldEditor2DOverlayConstructor, IntegrationWorldEditor2DOverlay> = new Map<
        IntegrationWorldEditor2DOverlayConstructor,
        IntegrationWorldEditor2DOverlay
    >(
        integrationsWithOverlays.flatMap(
            (integration: IntegrationWithOverlays): [key: IntegrationWorldEditor2DOverlayConstructor, value: IntegrationWorldEditor2DOverlay][] =>
                integration.worldEditor2D.overlays.map(
                    (
                        overlay: IntegrationWorldEditor2DOverlayConstructor
                    ): [key: IntegrationWorldEditor2DOverlayConstructor, value: IntegrationWorldEditor2DOverlay] => [overlay, new overlay(props.tab)]
                )
        )
    );
    for (const integration of integrationsWithOverlays) {
        detectedIntegrationsWithOverlays.set(integration.id, "not_loading");
    }
    // OPTIMIZE: If there are a lot of integration with overlays, this could cause a lag spike due to it trying to detect all of them at once.
    async function detectIntegrations(): Promise<void> {
        if (integrationDetectionStatus === "loading") return;
        integrationDetectionStatus = "loading";
        await Promise.all(
            integrationsWithOverlays.map(async (integration: IntegrationWithOverlays): Promise<void> => {
                if (integrationDetectionStatus !== "loading") return;
                if (detectedIntegrationsWithOverlays.get(integration.id) === "loading") return;
                detectedIntegrationsWithOverlays.set(integration.id, "loading");
                try {
                    const result: boolean = await integration.checkIfDetected(props.tab);
                    if (integrationDetectionStatus !== "loading") return;
                    detectedIntegrationsWithOverlays.set(integration.id, result ? integration : "no_data");
                } catch (e) {
                    if (integrationDetectionStatus !== "loading") return;
                    detectedIntegrationsWithOverlays.set(integration.id, "error");
                    console.error("Error while checking if integration is detected:", integration, "error:", e);
                }
            })
        );
        if (integrationDetectionStatus !== "loading") return;
        integrationDetectionStatus = "loaded";
    }
    // OPTIMIZE: If there are a lot of integration overlays, this could cause a lag spike due to it trying to load all of them at once.
    async function loadIntegrationOverlays(): Promise<void> {
        if (integrationDetectionStatus !== "loaded") return;
        await Promise.all(
            integrationOverlays.values().map(async (overlay: IntegrationWorldEditor2DOverlay): Promise<void> => {
                if (detectedIntegrationsWithOverlays.get(overlay.integration.id) !== overlay.integration) return;
                try {
                    await overlay.loadData();
                } catch (e) {
                    console.error("Error while loading integration overlay:", overlay, "error:", e);
                }
            })
        );
    }
    function unloadIntegrations(): void {
        for (const integration of integrationsWithOverlays) {
            detectedIntegrationsWithOverlays.set(integration.id, "not_loading");
        }
        integrationDetectionStatus = "not_loading";
        for (const integration of integrationsWithOverlays) {
            for (const overlay of integration.worldEditor2D.overlays) {
                integrationOverlays.get(overlay)?.unloadData();
            }
        }
    }
    async function reloadIntegrations(): Promise<void> {
        unloadIntegrations();
        await detectIntegrations();
        await loadIntegrationOverlays();
    }
    void reloadIntegrations();

    function cullCachedOutOfBoundsChunks(bounds: { min: Vector2; max: Vector2 }): void {
        const min: Vector2 = { x: Math.floor(bounds.min.x), y: Math.floor(bounds.min.y) };
        const max: Vector2 = { x: Math.ceil(bounds.max.x), y: Math.ceil(bounds.max.y) };
        // eslint-disable-next-line guard-for-in -- Performance optimization
        for (const x of cachedChunkColorData.keys()) {
            if (Number(x) < min.x || Number(x) > max.x) {
                cachedChunkColorData.delete(x);
                continue;
            }
            const cachedChunkColorDataX = cachedChunkColorData.get(x)!;
            for (const y of cachedChunkColorDataX.keys()) {
                if (Number(y) < min.y || Number(y) > max.y) {
                    cachedChunkColorDataX.delete(y);
                    continue;
                }
            }
        }
    }
    /** @deprecated */
    function cullCachedOutOfBoundsImageBitmaps(bounds: { min: Vector2; max: Vector2 }, scale: number): void {
        // eslint-disable-next-line guard-for-in -- Performance optimization
        for (const zoom in cachedChunkImageBitmaps) {
            if (Number(zoom) !== scale) {
                delete cachedChunkImageBitmaps[zoom];
                continue;
            }
            const cachedChunkImageBitmapsZoom: { [x: number]: { [y: number]: ImageBitmap | "loading" | "no_data" | "error" } } =
                cachedChunkImageBitmaps[scale]!;
            for (const x in cachedChunkImageBitmapsZoom) {
                // Make sure it isn't one of the static non-numeric keys.
                if (isNaN(Number(x))) continue;
                if (Number(x) < bounds.min.x || Number(x) > bounds.max.x) {
                    delete cachedChunkImageBitmapsZoom[x];
                    continue;
                }
                for (const y in cachedChunkImageBitmapsZoom[x]!) {
                    if (Number(y) < bounds.min.y || Number(y) > bounds.max.y) {
                        delete cachedChunkImageBitmapsZoom[x][y];
                        continue;
                    }
                }
            }
        }
    }
    function cullEmptyZoomParallelChunkImageBitmapLists(currentScale: number): void {
        for (const zoom in currentParallelLoadingImageBitmaps) {
            if (Number(zoom) === currentScale) continue;
            if (currentParallelLoadingImageBitmaps[zoom]!.length !== 0) continue;
            delete currentParallelLoadingImageBitmaps[zoom];
        }
    }
    let data3dKeySet: Set<string>;
    let data3dKeyCount = 0;
    let data2dKeySet: Set<string>;
    let data2dKeyCount = 0;
    let data2dLegacyKeySet: Set<string>;
    let data2dLegacyKeyCount = 0;
    let legacyTerrainKeySet: Set<string>;
    let legacyTerrainKeyCount = 0;
    if (config.views.world.modeSettings["2D"].checkCachedDBKeysForBiomeDataKeysIfAvailable && props.tab?.cachedDBKeys) {
        data3dKeySet = new Set(props.tab.cachedDBKeys.Data3D.map((buf: Buffer): string => buf.toString("hex")));
        data3dKeyCount = props.tab.cachedDBKeys.Data3D.length;
        data2dKeySet = new Set(props.tab.cachedDBKeys.Data2D.map((buf: Buffer): string => buf.toString("hex")));
        data2dKeyCount = props.tab.cachedDBKeys.Data2D.length;
        data2dLegacyKeySet = new Set(props.tab.cachedDBKeys.Data2DLegacy.map((buf: Buffer): string => buf.toString("hex")));
        data2dLegacyKeyCount = props.tab.cachedDBKeys.Data2DLegacy.length;
        legacyTerrainKeySet = new Set(props.tab.cachedDBKeys.LegacyTerrain.map((buf: Buffer): string => buf.toString("hex")));
        legacyTerrainKeyCount = props.tab.cachedDBKeys.LegacyTerrain.length;
    }

    function checkChunkForBiomeColorData(chunk: DimensionVectorXZ): boolean | null {
        if (typeof chunksDat === "object") {
            if (
                (chunk.dimension === 0 || chunk.dimension === "overworld") &&
                chunk.x >= 0 &&
                chunk.z >= 0 &&
                chunk.x < 32 &&
                chunk.z < 32 &&
                chunksDat.value.chunks.value.value[chunk.x]?.value[chunk.z]?.update_map.value.value.length === 256
            ) {
                return true;
            }
        } else if (chunksDat !== false && !props.tab.db) return null;
        if (!props.tab.db) return false;
        if (!config.views.world.modeSettings["2D"].checkCachedDBKeysForBiomeDataKeysIfAvailable || !props.tab?.cachedDBKeys) return null;
        if (!data3dKeySet || data3dKeyCount !== props.tab.cachedDBKeys.Data3D.length) {
            data3dKeySet = new Set(props.tab.cachedDBKeys.Data3D.map((buf: Buffer): string => buf.toString("hex")));
            data3dKeyCount = props.tab.cachedDBKeys.Data3D.length;
        }
        if (!data2dKeySet || data2dKeyCount !== props.tab.cachedDBKeys.Data2D.length) {
            data2dKeySet = new Set(props.tab.cachedDBKeys.Data2D.map((buf: Buffer): string => buf.toString("hex")));
            data2dKeyCount = props.tab.cachedDBKeys.Data2D.length;
        }
        if (!data2dLegacyKeySet || data2dLegacyKeyCount !== props.tab.cachedDBKeys.Data2DLegacy.length) {
            data2dLegacyKeySet = new Set(props.tab.cachedDBKeys.Data2DLegacy.map((buf: Buffer): string => buf.toString("hex")));
            data2dLegacyKeyCount = props.tab.cachedDBKeys.Data2DLegacy.length;
        }
        if (!legacyTerrainKeySet || legacyTerrainKeyCount !== props.tab.cachedDBKeys.LegacyTerrain.length) {
            legacyTerrainKeySet = new Set(props.tab.cachedDBKeys.LegacyTerrain.map((buf: Buffer): string => buf.toString("hex")));
            legacyTerrainKeyCount = props.tab.cachedDBKeys.LegacyTerrain.length;
        }
        if (data3dKeySet?.has(generateChunkKeyFromIndices(chunk, "Data3D").toString("hex"))) {
            return true;
        }
        if (data2dKeySet?.has(generateChunkKeyFromIndices(chunk, "Data2D").toString("hex"))) {
            return true;
        }
        if (data2dLegacyKeySet?.has(generateChunkKeyFromIndices(chunk, "Data2DLegacy").toString("hex"))) {
            return true;
        }
        if (legacyTerrainKeySet?.has(generateChunkKeyFromIndices(chunk, "LegacyTerrain").toString("hex"))) {
            return true;
        }
        return data3dKeySet && data2dKeySet && data2dLegacyKeySet && legacyTerrainKeySet && chunksDat !== undefined && chunksDat !== "loading" ? false : null;
    }
    function normalizeHeightValue(value: number, min: number, range: number): number {
        return (value - min) / range;
    }
    // IDEA: When only chunk.dat data is present, if the default render type is "biome", use "blocks_accurate" or "blocks_map" instead, once that is implemented.
    // IDEA: Make the height map be the height map below the set Y level in some situations, maybe have an option for it.
    // BUG: In some older chunk verisons in the nether and possible other dimensions, the height map is actually not shifted up 1, so the nether would say 127 instead of 128, though this may just be it not including bedrock. The heightmap displays should be updated to reflect this.
    async function getChunkBiomeColorData(
        chunk: DimensionVectorXZ
    ): Promise<{ colorData: Uint8ClampedArray; biomeData: Int32Array; heightMap?: Uint16Array; heightRange?: [min: number, max: number] | null } | null> {
        const dbOpen = !!props.tab?.db?.isOpen();
        if (!dbOpen && typeof chunksDat !== "object") throw new Error("Database is not open and chunks.dat is either not present or not loaded.");
        if (config.views.world.modeSettings["2D"].checkCachedDBKeysForBiomeDataKeysIfAvailable && props.tab?.cachedDBKeys) {
            if (!data3dKeySet || data3dKeyCount !== props.tab.cachedDBKeys.Data3D.length) {
                data3dKeySet = new Set(props.tab.cachedDBKeys.Data3D.map((buf: Buffer): string => buf.toString("hex")));
                data3dKeyCount = props.tab.cachedDBKeys.Data3D.length;
            }
            if (!data2dKeySet || data2dKeyCount !== props.tab.cachedDBKeys.Data2D.length) {
                data2dKeySet = new Set(props.tab.cachedDBKeys.Data2D.map((buf: Buffer): string => buf.toString("hex")));
                data2dKeyCount = props.tab.cachedDBKeys.Data2D.length;
            }
            if (!data2dLegacyKeySet || data2dLegacyKeyCount !== props.tab.cachedDBKeys.Data2DLegacy.length) {
                data2dLegacyKeySet = new Set(props.tab.cachedDBKeys.Data2DLegacy.map((buf: Buffer): string => buf.toString("hex")));
                data2dLegacyKeyCount = props.tab.cachedDBKeys.Data2DLegacy.length;
            }
            if (!legacyTerrainKeySet || legacyTerrainKeyCount !== props.tab.cachedDBKeys.LegacyTerrain.length) {
                legacyTerrainKeySet = new Set(props.tab.cachedDBKeys.LegacyTerrain.map((buf: Buffer): string => buf.toString("hex")));
                legacyTerrainKeyCount = props.tab.cachedDBKeys.LegacyTerrain.length;
            }
        }
        const colorData = new Uint8ClampedArray(16 * 16 * 4);
        const biomeData = new Int32Array(16 * 16);
        const heightMap = new Uint16Array(16 * 16);
        let __cachedOldWorldData2D__: Buffer | null = null;
        let version: number | undefined;
        // FIXME: If the world is an old world, and both Data3D and Data2D are present, and the version is between 35 and 38 (inclusive), then the Data2D should be used instead of the Data3D.
        data3dParser: {
            if (!props.tab?.db || !dbOpen) break data3dParser;
            const data3dKey: Buffer<ArrayBuffer> = generateChunkKeyFromIndices(chunk, "Data3D");
            // if (CHECK_CACHED_DB_KEYS_FOR_DATA3D_KEY_IF_AVAILABLE && !props.tab.cachedDBKeys?.Data3D.some((key: Buffer): boolean => key.equals(data3dKey))) {
            //     break data3dParser;
            // }
            if (
                config.views.world.modeSettings["2D"].checkCachedDBKeysForBiomeDataKeysIfAvailable &&
                data3dKeySet &&
                !data3dKeySet.has(data3dKey.toString("hex"))
            ) {
                break data3dParser;
            }

            const versionRaw: Buffer | null = await props.tab.db.get(generateChunkKeyFromIndices(chunk, "Version"));
            version = versionRaw ? (versionRaw[0] ?? undefined) : undefined;

            checkIfOldWorldShouldUseData2D: if (
                isOldWorld &&
                version !== undefined &&
                version >= 35 // TEMP: See if maybe some versions between 23 and 30 (inclusive) had the old world type using Data2D keys instead of Data3D. For those versions, and maybe for these two, maybe this should be after Data3D is parsed so it can check the number of subchunks in the Data3D.
            ) {
                const data2dKey: Buffer<ArrayBuffer> = generateChunkKeyFromIndices(chunk, "Data2D");
                if (config.views.world.modeSettings["2D"].checkCachedDBKeysForBiomeDataKeysIfAvailable && data2dKeySet) {
                    if (!data2dKeySet.has(data2dKey.toString("hex"))) break checkIfOldWorldShouldUseData2D;
                } else if (!props.tab.cachedDBKeys || props.tab.cachedDBKeys.Data2D.length) {
                    __cachedOldWorldData2D__ = await props.tab.db.get(data2dKey);
                    if (!__cachedOldWorldData2D__) break checkIfOldWorldShouldUseData2D;
                } else break checkIfOldWorldShouldUseData2D;
                if (!props.tab.cachedDBKeys || props.tab.cachedDBKeys.GeneratedPreCavesAndCliffsBlending.length) {
                    const generatedPreCavesAndCliffsBlendingKey: Buffer<ArrayBuffer> = generateChunkKeyFromIndices(chunk, "GeneratedPreCavesAndCliffsBlending");
                    const generatedPreCavesAndCliffsBlending: Buffer | null = await props.tab.db.get(generatedPreCavesAndCliffsBlendingKey);
                    if (generatedPreCavesAndCliffsBlending?.[0] === 1) break checkIfOldWorldShouldUseData2D;
                    // TEST: Check if GeneratedPreCavesAndCliffsBlending was present on all versions where Data2D is used instead of Data3D and if it was 0 in all of those versions for old world chunks, if that is the case, then this being 0 while Data2D is present can be used as a required condition to skip Data3D and use Data2D instead, and it would guarantee that this chunk data is for an old world chunk.
                    if (generatedPreCavesAndCliffsBlending?.[0] === 0) break data3dParser;
                }
                break data3dParser;
            }

            const data3d: Buffer | null = await props.tab.db.get(data3dKey);
            if (!data3d) break data3dParser;
            const data3dData: NBTSchemas.NBTSchemaTypes.Data3D = entryContentTypeToFormatMap.Data3D.parse(data3d);
            let heightRange: [number, number] | null;
            try {
                heightRange = await getHeightRangeForChunk(
                    props.tab.db,
                    chunk,
                    typeof levelChunkMetaDataDictionary === "object" ? levelChunkMetaDataDictionary : undefined,
                    {
                        type: "Data3D",
                        subchunkCount: data3dData.value.biomes.value.value.length,
                        dimension: chunk.dimension,
                        version,
                        isOldWorldType: isOldWorld ?? undefined,
                    }
                );
            } catch (e) {
                console.error("Error getting height range for chunk:", chunk, "Error:", e);
                heightRange = null;
            }
            for (let x = 0; x < 16; x++) {
                zLoop: for (let z = 0; z < 16; z++) {
                    if (props.dataStorageObject.worldEditor2D.layer === "surface") {
                        const heightMapPosition_unclamped: number | undefined = data3dData.value.heightMap.value.value[x]?.value[z];
                        heightMapPositionBiomeDataRetriever: if (
                            heightMapPosition_unclamped !== undefined &&
                            config.views.world.modeSettings["2D"].useData3DHeightmapForSurfaceBiomePosition
                        ) {
                            const heightMapPosition: number = (heightMapPosition_unclamped & 0xffff) - 1;
                            const subchunkIndex: number = Math.floor(heightMapPosition / 16);
                            const subchunk = data3dData.value.biomes.value.value[subchunkIndex];
                            if (!subchunk) break heightMapPositionBiomeDataRetriever;
                            const subchunkYOffset: number = heightMapPosition % 16;
                            const palette: number[] = subchunk.palette.value.value;
                            const biomeId: number | undefined = palette[subchunk.values.value.value[offsetToChunkBlockIndex({ x, y: subchunkYOffset, z })]!];
                            if (biomeId === undefined) {
                                console.warn(
                                    "Could not find biome for",
                                    { x, y: subchunkYOffset, z, chunk, heightMapPosition },
                                    `(${offsetToChunkBlockIndex({ x, y: subchunkYOffset, z })});`,
                                    "There was no palette entry at index",
                                    subchunk.values.value.value[offsetToChunkBlockIndex({ x, y: subchunkYOffset, z })],
                                    subchunk.values.value.value
                                );
                                break heightMapPositionBiomeDataRetriever;
                            }
                            const color: `rgb(${number}, ${number}, ${number})` = getBiomeColor(biomeId);
                            const [r, g, b] = (/^rgb\((\d+), (\d+), (\d+)\)$/.exec(color)?.slice(1).map(Number) ?? [-1, -1, -1]) as [number, number, number];
                            if (r === -1) {
                                throw new TypeError(
                                    `Invalid biome color: ${color}; Biome ID: ${biomeId}; Subchunk index: ${subchunkIndex}; Subchunk Y offset: ${subchunkYOffset}; X: ${x}; Z: ${z}`
                                );
                            }
                            const colorDataIndex: number = offsetTo2DChunkBlockColorDataIndex({ x, z });
                            colorData.set([r, g, b, 255], colorDataIndex);
                            biomeData[colorDataIndex / 4] = biomeId;
                            heightMap[colorDataIndex / 4] = heightMapPosition_unclamped;
                            continue;
                        }

                        // This is for chunks generated on worlds using the Caves & Cliffs experimental toggle or in 1.18.0 betas before 1.18.0.25.
                        let maxOceanOnlySubchunkIndex: number | null = null;
                        if (version !== undefined && version < 39 && heightMapPosition_unclamped !== undefined) {
                            const heightMapPosition: number = (heightMapPosition_unclamped & 0xffff) - 1;
                            maxOceanOnlySubchunkIndex = Math.floor(heightMapPosition / 16);
                        }

                        for (let i = data3dData.value.biomes.value.value.length - 1; i >= 0; i--) {
                            const subchunk = data3dData.value.biomes.value.value[i];
                            if (!subchunk) continue;
                            if (subchunk.values.value.value.length !== 4096) continue;
                            const palette: number[] = subchunk.palette.value.value;

                            // This is for chunks generated on worlds using the Caves & Cliffs experimental toggle or in 1.18.0 betas before 1.18.0.25.
                            if (maxOceanOnlySubchunkIndex !== null && i > maxOceanOnlySubchunkIndex && palette.length === 1 && palette[0] === 0) continue;

                            const biomeId: number | undefined = palette[subchunk.values.value.value[offsetToChunkBlockIndex({ x, y: 15, z })]!];
                            if (biomeId === -1) {
                                for (let subchunkYOffset = 15; subchunkYOffset >= 0; subchunkYOffset--) {
                                    const biomeId: number | undefined =
                                        palette[subchunk.values.value.value[offsetToChunkBlockIndex({ x, y: subchunkYOffset, z })]!];
                                    if (biomeId === -1) continue;
                                    if (biomeId === undefined) continue;
                                    const color: `rgb(${number}, ${number}, ${number})` = getBiomeColor(biomeId);
                                    const [r, g, b] = (/^rgb\((\d+), (\d+), (\d+)\)$/.exec(color)?.slice(1).map(Number) ?? [-1, -1, -1]) as [
                                        number,
                                        number,
                                        number,
                                    ];
                                    if (r === -1) {
                                        throw new TypeError(
                                            `Invalid biome color: ${color}; Biome ID: ${biomeId}; Subchunk index: ${i}; X: ${x}; Y: ${subchunkYOffset}; Z: ${z}`
                                        );
                                    }
                                    const colorDataIndex: number = offsetTo2DChunkBlockColorDataIndex({ x, z });
                                    colorData.set([r, g, b, 255], colorDataIndex);
                                    biomeData[colorDataIndex / 4] = biomeId;
                                    heightMap[colorDataIndex / 4] = data3dData.value.heightMap.value.value[x]?.value[z] ?? 0;
                                    continue zLoop;
                                }
                                continue;
                            }
                            if (biomeId === undefined) continue;
                            const color: `rgb(${number}, ${number}, ${number})` = getBiomeColor(biomeId);
                            const [r, g, b] = (/^rgb\((\d+), (\d+), (\d+)\)$/.exec(color)?.slice(1).map(Number) ?? [-1, -1, -1]) as [number, number, number];
                            if (r === -1) {
                                throw new TypeError(`Invalid biome color: ${color}; Biome ID: ${biomeId}; Subchunk index: ${i}; X: ${x}; Y: 15; Z: ${z}`);
                            }
                            const colorDataIndex: number = offsetTo2DChunkBlockColorDataIndex({ x, z });
                            colorData.set([r, g, b, 255], colorDataIndex);
                            biomeData[colorDataIndex / 4] = biomeId;
                            heightMap[colorDataIndex / 4] = data3dData.value.heightMap.value.value[x]?.value[z] ?? 0;
                            continue zLoop;
                        }
                        const colorDataIndex: number = offsetTo2DChunkBlockColorDataIndex({ x, z });
                        biomeData[colorDataIndex / 4] = -2;
                        heightMap[colorDataIndex / 4] = data3dData.value.heightMap.value.value[x]?.value[z] ?? 0;
                        continue;
                    }

                    if (props.dataStorageObject.worldEditor2D.layer === "underground") {
                        let fallbackBiomeId: number | undefined;
                        let fallbackBiomeIdDetails: (Vector3 & { i: number }) | undefined;
                        const CAVE_BIOMES: number[] = [
                            // Don't include the deep dark.
                            // BiomeData.int_map["minecraft:deep_dark"],
                            BiomeData.int_map["minecraft:dripstone_caves"],
                            BiomeData.int_map["minecraft:lush_caves"],
                            BiomeData.int_map["minecraft:sulfur_caves"],
                        ];
                        for (let i = data3dData.value.biomes.value.value.length - 1; i >= 0; i--) {
                            const subchunk = data3dData.value.biomes.value.value[i];
                            if (!subchunk) continue;
                            if (subchunk.values.value.value.length !== 4096) continue;
                            const palette: number[] = subchunk.palette.value.value;
                            for (let subchunkYOffset = 15; subchunkYOffset >= 0; subchunkYOffset--) {
                                const biomeId: number | undefined =
                                    palette[subchunk.values.value.value[offsetToChunkBlockIndex({ x, y: subchunkYOffset, z })]!];
                                if (biomeId === -1) continue;
                                if (biomeId === undefined) continue;
                                fallbackBiomeId ??= biomeId;
                                fallbackBiomeIdDetails ??= { x, y: subchunkYOffset, z, i };
                                if (!CAVE_BIOMES.includes(biomeId)) continue;
                                const color: `rgb(${number}, ${number}, ${number})` = getBiomeColor(biomeId);
                                const [r, g, b] = (/^rgb\((\d+), (\d+), (\d+)\)$/.exec(color)?.slice(1).map(Number) ?? [-1, -1, -1]) as [
                                    number,
                                    number,
                                    number,
                                ];
                                if (r === -1) {
                                    throw new TypeError(
                                        `Invalid biome color: ${color}; Biome ID: ${biomeId}; Subchunk index: ${i}; X: ${x}; Y: ${subchunkYOffset}; Z: ${z}`
                                    );
                                }
                                const colorDataIndex: number = offsetTo2DChunkBlockColorDataIndex({ x, z });
                                colorData.set([r, g, b, 255], colorDataIndex);
                                biomeData[colorDataIndex / 4] = biomeId;
                                heightMap[colorDataIndex / 4] = data3dData.value.heightMap.value.value[x]?.value[z] ?? 0;
                                continue zLoop;
                            }
                        }
                        if (fallbackBiomeId === undefined || fallbackBiomeIdDetails === undefined) {
                            const colorDataIndex: number = offsetTo2DChunkBlockColorDataIndex({ x, z });
                            biomeData[colorDataIndex / 4] = -2;
                            heightMap[colorDataIndex / 4] = data3dData.value.heightMap.value.value[x]?.value[z] ?? 0;
                            continue;
                        }
                        const color: `rgb(${number}, ${number}, ${number})` = getBiomeColor(fallbackBiomeId);
                        const [r, g, b] = (/^rgb\((\d+), (\d+), (\d+)\)$/.exec(color)?.slice(1).map(Number) ?? [-1, -1, -1]) as [number, number, number];
                        if (r === -1) {
                            throw new TypeError(
                                `Invalid biome color: ${color}; Biome ID: ${fallbackBiomeId}; Subchunk index: ${fallbackBiomeIdDetails.i}; X: ${fallbackBiomeIdDetails.x}; Y: ${fallbackBiomeIdDetails.y}; Z: ${fallbackBiomeIdDetails.z}`
                            );
                        }
                        const colorDataIndex: number = offsetTo2DChunkBlockColorDataIndex({ x, z });
                        colorData.set([r, g, b, 255], colorDataIndex);
                        biomeData[colorDataIndex / 4] = fallbackBiomeId;
                        heightMap[colorDataIndex / 4] = data3dData.value.heightMap.value.value[x]?.value[z] ?? 0;
                        continue;
                    }

                    if (props.dataStorageObject.worldEditor2D.layer === "bottom") {
                        const y = -51;
                        const minSubChunk = heightRange ? heightRange[0] / 16 : -4;
                        const subchunkIndex = Math.floor(y / 16) - minSubChunk;
                        const subchunk = data3dData.value.biomes.value.value[subchunkIndex];
                        if (!subchunk) {
                            const colorDataIndex: number = offsetTo2DChunkBlockColorDataIndex({ x, z });
                            biomeData[colorDataIndex / 4] = -2;
                            heightMap[colorDataIndex / 4] = data3dData.value.heightMap.value.value[x]?.value[z] ?? 0;
                            continue;
                        }
                        if (subchunk.values.value.value.length !== 4096) {
                            const colorDataIndex: number = offsetTo2DChunkBlockColorDataIndex({ x, z });
                            biomeData[colorDataIndex / 4] = -2;
                            heightMap[colorDataIndex / 4] = data3dData.value.heightMap.value.value[x]?.value[z] ?? 0;
                            continue;
                        }
                        const subchunkYOffset: number = (y + minSubChunk * 16) % 16;
                        const palette: number[] = subchunk.palette.value.value;
                        const biomeId: number | undefined = palette[subchunk.values.value.value[offsetToChunkBlockIndex({ x, y: subchunkYOffset, z })]!];
                        if (biomeId === undefined) {
                            const colorDataIndex: number = offsetTo2DChunkBlockColorDataIndex({ x, z });
                            biomeData[colorDataIndex / 4] = -2;
                            heightMap[colorDataIndex / 4] = data3dData.value.heightMap.value.value[x]?.value[z] ?? 0;
                            continue;
                        }
                        const color: `rgb(${number}, ${number}, ${number})` = getBiomeColor(biomeId);
                        const [r, g, b] = (/^rgb\((\d+), (\d+), (\d+)\)$/.exec(color)?.slice(1).map(Number) ?? [-1, -1, -1]) as [number, number, number];
                        if (r === -1) {
                            throw new TypeError(
                                `Invalid biome color: ${color}; Biome ID: ${biomeId}; Subchunk index: ${subchunkIndex}; X: ${x}; Y: ${subchunkYOffset}; Z: ${z}`
                            );
                        }
                        const colorDataIndex: number = offsetTo2DChunkBlockColorDataIndex({ x, z });
                        colorData.set([r, g, b, 255], colorDataIndex);
                        biomeData[colorDataIndex / 4] = biomeId;
                        heightMap[colorDataIndex / 4] = data3dData.value.heightMap.value.value[x]?.value[z] ?? 0;
                        continue;
                    }

                    if (typeof props.dataStorageObject.worldEditor2D.layer === "number") {
                        const y: number = props.dataStorageObject.worldEditor2D.layer;
                        const minSubChunk = heightRange ? heightRange[0] / 16 : -4;
                        const subchunkIndex = Math.floor(y / 16) - minSubChunk;
                        const subchunk = data3dData.value.biomes.value.value[subchunkIndex];
                        if (!subchunk) {
                            const colorDataIndex: number = offsetTo2DChunkBlockColorDataIndex({ x, z });
                            biomeData[colorDataIndex / 4] = -2;
                            heightMap[colorDataIndex / 4] = data3dData.value.heightMap.value.value[x]?.value[z] ?? 0;
                            continue;
                        }
                        if (subchunk.values.value.value.length !== 4096) {
                            const colorDataIndex: number = offsetTo2DChunkBlockColorDataIndex({ x, z });
                            biomeData[colorDataIndex / 4] = -2;
                            heightMap[colorDataIndex / 4] = data3dData.value.heightMap.value.value[x]?.value[z] ?? 0;
                            continue;
                        }
                        const subchunkYOffset: number = (y + minSubChunk * 16) % 16;
                        const palette: number[] = subchunk.palette.value.value;
                        const biomeId: number | undefined = palette[subchunk.values.value.value[offsetToChunkBlockIndex({ x, y: subchunkYOffset, z })]!];
                        if (biomeId === undefined) {
                            const colorDataIndex: number = offsetTo2DChunkBlockColorDataIndex({ x, z });
                            biomeData[colorDataIndex / 4] = -2;
                            heightMap[colorDataIndex / 4] = data3dData.value.heightMap.value.value[x]?.value[z] ?? 0;
                            continue;
                        }
                        const color: `rgb(${number}, ${number}, ${number})` = getBiomeColor(biomeId);
                        const [r, g, b] = (/^rgb\((\d+), (\d+), (\d+)\)$/.exec(color)?.slice(1).map(Number) ?? [-1, -1, -1]) as [number, number, number];
                        if (r === -1) {
                            throw new TypeError(
                                `Invalid biome color: ${color}; Biome ID: ${biomeId}; Subchunk index: ${subchunkIndex}; X: ${x}; Y: ${subchunkYOffset}; Z: ${z}`
                            );
                        }
                        const colorDataIndex: number = offsetTo2DChunkBlockColorDataIndex({ x, z });
                        colorData.set([r, g, b, 255], colorDataIndex);
                        biomeData[colorDataIndex / 4] = biomeId;
                        heightMap[colorDataIndex / 4] = data3dData.value.heightMap.value.value[x]?.value[z] ?? 0;
                        continue;
                    }
                }
            }
            return { colorData, biomeData, heightMap, heightRange };
        }
        data2dParser: {
            if (!props.tab?.db || !dbOpen) break data2dParser;
            const data2dKey: Buffer<ArrayBuffer> = generateChunkKeyFromIndices(chunk, "Data2D");
            if (
                !__cachedOldWorldData2D__ &&
                config.views.world.modeSettings["2D"].checkCachedDBKeysForBiomeDataKeysIfAvailable &&
                data2dKeySet &&
                !data2dKeySet.has(data2dKey.toString("hex"))
            ) {
                break data2dParser;
            }
            const data2d: Buffer | null = __cachedOldWorldData2D__ ?? (await props.tab.db.get(data2dKey));
            if (!data2d) break data2dParser;
            const data2dData: NBTSchemas.NBTSchemaTypes.Data2D = entryContentTypeToFormatMap.Data2D.parse(data2d);
            if (data2dData.value.biomeData.value.value.length !== 16) {
                throw new Error(`Invalid Data2D biome data for chunk: ${JSON.stringify(chunk)}; There are not exactly 16 rows of biome data.`);
            }
            if (data2dData.value.biomeData.value.value.some((subchunk): boolean => subchunk.value.length !== 16)) {
                throw new Error(
                    `Invalid Data2D biome data for chunk: ${JSON.stringify(chunk)}; One or more rows of biome data do not contain exactly 16 entries.`
                );
            }
            let heightRange: [number, number] | null;
            try {
                heightRange = await getHeightRangeForChunk(
                    props.tab.db,
                    chunk,
                    typeof levelChunkMetaDataDictionary === "object" ? levelChunkMetaDataDictionary : undefined,
                    { type: "Data2D", dimension: chunk.dimension, version, isOldWorldType: isOldWorld ?? undefined }
                );
            } catch (e) {
                console.error("Error getting height range for chunk:", chunk, "Error:", e);
                heightRange = null;
            }
            for (let x = 0; x < 16; x++) {
                for (let z = 0; z < 16; z++) {
                    const biomeId: number = data2dData.value.biomeData.value.value[x]!.value[z]!;
                    const color: `rgb(${number}, ${number}, ${number})` = getBiomeColor(biomeId);
                    const [r, g, b] = (/^rgb\((\d+), (\d+), (\d+)\)$/.exec(color)?.slice(1).map(Number) ?? [-1, -1, -1]) as [number, number, number];
                    if (r === -1) throw new TypeError(`Invalid biome color: ${color}; Biome ID: ${biomeId}; X: ${x}; Z: ${z}`);
                    const colorDataIndex: number = offsetTo2DChunkBlockColorDataIndex({ x, z });
                    colorData.set([r, g, b, 255], colorDataIndex);
                    biomeData[colorDataIndex / 4] = biomeId;
                    heightMap[colorDataIndex / 4] = data2dData.value.heightMap.value.value[x]?.value[z] ?? 0;
                }
            }
            return { colorData, biomeData, heightMap, heightRange };
        }
        data2dLegacyParser: {
            if (!props.tab?.db || !dbOpen) break data2dLegacyParser;
            const data2dLegacyKey: Buffer<ArrayBuffer> = generateChunkKeyFromIndices(chunk, "Data2DLegacy");
            if (
                config.views.world.modeSettings["2D"].checkCachedDBKeysForBiomeDataKeysIfAvailable &&
                data2dLegacyKeySet &&
                !data2dLegacyKeySet.has(data2dLegacyKey.toString("hex"))
            ) {
                break data2dLegacyParser;
            }
            const data2dLegacy: Buffer | null = await props.tab.db.get(data2dLegacyKey);
            if (!data2dLegacy) break data2dLegacyParser;
            const data2dLegacyData: NBTSchemas.NBTSchemaTypes.Data2DLegacy = entryContentTypeToFormatMap.Data2DLegacy.parse(data2dLegacy);
            if (data2dLegacyData.value.biomeData.value.value.length !== 16) {
                throw new Error(`Invalid Data2DLegacy biome data for chunk: ${JSON.stringify(chunk)}; There are not exactly 16 rows of biome data.`);
            }
            if (data2dLegacyData.value.biomeData.value.value.some((subchunk): boolean => subchunk.value.length !== 16)) {
                throw new Error(
                    `Invalid Data2DLegacy biome data for chunk: ${JSON.stringify(chunk)}; One or more rows of biome data do not contain exactly 16 entries.`
                );
            }
            let heightRange: [number, number] | null;
            try {
                heightRange = await getHeightRangeForChunk(
                    props.tab.db,
                    chunk,
                    typeof levelChunkMetaDataDictionary === "object" ? levelChunkMetaDataDictionary : undefined,
                    { type: "Data2DLegacy" }
                );
            } catch (e) {
                console.error("Error getting height range for chunk:", chunk, "Error:", e);
                heightRange = null;
            }
            const rawColorData = data2dLegacyData.value.biomeData.value.value;
            for (let x = 0; x < 16; x++) {
                const rawColorData_row = rawColorData[x]!.value;
                for (let z = 0; z < 16; z++) {
                    const rawColorData_entry = rawColorData_row[z]!.value;
                    const colorDataIndex: number = offsetTo2DChunkBlockColorDataIndex({ x, z });
                    const biomeId: number = rawColorData_entry[0];
                    if (config.views.world.modeSettings["2D"].useGrassTintColorInsteadOfBiomeColorForOldChunkFormats) {
                        colorData.set([rawColorData_entry[1], rawColorData_entry[2], rawColorData_entry[3], 255], colorDataIndex);
                        biomeData[colorDataIndex / 4] = biomeId;
                        heightMap[colorDataIndex / 4] = data2dLegacyData.value.heightMap.value.value[x]?.value[z] ?? 0;
                        continue;
                    }
                    const color: `rgb(${number}, ${number}, ${number})` = getBiomeColor(biomeId);
                    const [r, g, b] = (/^rgb\((\d+), (\d+), (\d+)\)$/.exec(color)?.slice(1).map(Number) ?? [-1, -1, -1]) as [number, number, number];
                    if (r === -1) throw new TypeError(`Invalid biome color: ${color}; Biome ID: ${biomeId}; X: ${x}; Z: ${z}`);
                    colorData.set([r, g, b, 255], colorDataIndex);
                    biomeData[colorDataIndex / 4] = biomeId;
                    heightMap[colorDataIndex / 4] = data2dLegacyData.value.heightMap.value.value[x]?.value[z] ?? 0;
                }
            }
            return { colorData, biomeData, heightMap, heightRange };
        }
        legacyTerrainParser: {
            if (!props.tab?.db || !dbOpen) break legacyTerrainParser;
            // REVIEW: LegacyTerrain may not actually contain biome IDs, the grass_color property either contains BiomeID,R,G,B entries or R,G,B,A entries, figure out which one it is.
            const legacyTerrainKey: Buffer<ArrayBuffer> = generateChunkKeyFromIndices(chunk, "LegacyTerrain");
            if (
                config.views.world.modeSettings["2D"].checkCachedDBKeysForBiomeDataKeysIfAvailable &&
                legacyTerrainKeySet &&
                !legacyTerrainKeySet.has(legacyTerrainKey.toString("hex"))
            ) {
                break legacyTerrainParser;
            }
            const legacyTerrain: Buffer | null = await props.tab.db.get(legacyTerrainKey);
            if (!legacyTerrain) break legacyTerrainParser;
            const legacyTerrainData: NBTSchemas.NBTSchemaTypes.LegacyTerrain = entryContentTypeToFormatMap.LegacyTerrain.parse(legacyTerrain);
            if (legacyTerrainData.value.grass_color.value.value.length !== 1024) {
                throw new Error(`Invalid LegacyTerrain biome data for chunk: ${JSON.stringify(chunk)}; There are not exactly 1024 bytes of biome data.`);
            }
            let heightRange: [number, number] | null;
            try {
                heightRange = await getHeightRangeForChunk(
                    props.tab.db,
                    chunk,
                    typeof levelChunkMetaDataDictionary === "object" ? levelChunkMetaDataDictionary : undefined,
                    { type: "LegacyTerrain" }
                );
            } catch (e) {
                console.error("Error getting height range for chunk:", chunk, "Error:", e);
                heightRange = null;
            }
            const rawColorData: number[] = legacyTerrainData.value.grass_color.value.value;
            for (let x = 0; x < 16; x++) {
                for (let z = 0; z < 16; z++) {
                    const colorDataIndex: number = offsetTo2DChunkBlockColorDataIndex({ x, z });
                    const biomeId: number | undefined = rawColorData[colorDataIndex];
                    if (biomeId === undefined) continue;
                    if (config.views.world.modeSettings["2D"].useGrassTintColorInsteadOfBiomeColorForOldChunkFormats) {
                        colorData.set(
                            [rawColorData[colorDataIndex + 1]!, rawColorData[colorDataIndex + 2]!, rawColorData[colorDataIndex + 3]!, 255],
                            colorDataIndex
                        );
                        biomeData[colorDataIndex / 4] = biomeId;
                        heightMap[colorDataIndex / 4] = legacyTerrainData.value.height_map.value.value[colorDataIndex / 4] ?? 0;
                        continue;
                    }
                    const color: `rgb(${number}, ${number}, ${number})` = getBiomeColor(biomeId);
                    const [r, g, b] = (/^rgb\((\d+), (\d+), (\d+)\)$/.exec(color)?.slice(1).map(Number) ?? [-1, -1, -1]) as [number, number, number];
                    if (r === -1) throw new TypeError(`Invalid biome color: ${color}; Biome ID: ${biomeId}; X: ${x}; Z: ${z}`);
                    colorData.set([r, g, b, 255], colorDataIndex);
                    biomeData[colorDataIndex / 4] = biomeId;
                    heightMap[colorDataIndex / 4] = legacyTerrainData.value.height_map.value.value[colorDataIndex / 4] ?? 0;
                }
            }
            return { colorData, biomeData, heightMap, heightRange };
        }
        chunksDatParser: {
            if (typeof chunksDat !== "object") break chunksDatParser;
            if (chunk.dimension !== "overworld" && chunk.dimension !== 0) break chunksDatParser;
            if (chunk.x < 0 || chunk.z < 0 || chunk.x >= 32 || chunk.z >= 32) break chunksDatParser;
            const chunkData = chunksDat.value.chunks.value.value[chunk.x]?.value[chunk.z];
            if (!chunkData) break chunksDatParser;
            if (chunkData.update_map.value.value.length !== 256) break chunksDatParser;
            // const chunkUpdateMap: number[] = chunkData.update_map.value.value;
            const chunkBlockIds: number[] = chunkData.block_ids.value.value;

            for (let x = 0; x < 16; x++) {
                for (let z = 0; z < 16; z++) {
                    const colorDataIndex: number = offsetTo2DChunkBlockColorDataIndex({ x, z });
                    const dataIndex: number = offsetTo2DChunkBlockDataIndex({ x, z });
                    // TODO (Config): Add a config option or way to display the modification states, with a way to display which subchunks are modified, maybe have multiple modes for different ways of displaying it, or maybe have hover info for it.
                    colorData.set(/* chunkUpdateMap[dataIndex] !== 0 ? [128, 0, 0, 255] : */ [128, 128, 128, 255], colorDataIndex); // TODO (Config): Make this base color configurable.
                    biomeData[dataIndex] = -2;
                    for (let y = 127; y >= 0; y--) {
                        // FIXME: This needs to exclude liquid and partial blocks and maybe also have an option to not exclude liquid or partial blocks, just not exclude liquid blocks, or just not exclude partial blocks.
                        if (chunkBlockIds[offsetToChunkBlock128Index({ x, y, z })] === 0) continue;
                        heightMap[dataIndex] = y + 1;
                        break;
                    }
                }
            }
            return { colorData, biomeData, heightMap, heightRange: [0, 128] };
        }
        return null;
    }
    function offsetTo2DChunkBlockColorDataIndex(offset: VectorXZ): number {
        return ((offset.x & 0xf) | ((offset.z & 0xf) << 4)) * 4;
    }
    function offsetTo2DChunkBlockDataIndex(offset: VectorXZ): number {
        return (offset.x & 0xf) | ((offset.z & 0xf) << 4);
    }
    // function blockToPixelBounds(
    //     block: VectorXZ,
    //     bounds: { min: Vector2; max: Vector2 },
    //     _size: { width: number; height: number },
    //     scale: number
    // ): { min: Vector2; max: Vector2 } {
    //     return {
    //         min: { x: Math.floor((block.x / 16 - bounds.min.x) * scale), y: Math.floor((block.z / 16 - bounds.min.y) * scale) },
    //         max: { x: Math.ceil(((block.x + 1) / 16 - bounds.min.x) * scale), y: Math.ceil(((block.z + 1) / 16 - bounds.min.y) * scale) },
    //     };
    // }
    /** @deprecated */
    function drawCachedChunks(
        ctx: CanvasRenderingContext2D,
        bounds: { min: Vector2; max: Vector2 },
        _blockBounds: { min: VectorXZ; max: VectorXZ },
        _size: { width: number; height: number },
        scale: number
    ): void {
        const roundedBounds: { min: Vector2; max: Vector2 } = {
            min: { x: Math.floor(bounds.min.x), y: Math.floor(bounds.min.y) },
            max: { x: Math.ceil(bounds.max.x), y: Math.ceil(bounds.max.y) },
        };
        // blockBounds = {
        //     min: { x: Math.floor(blockBounds.min.x), z: Math.floor(blockBounds.min.z) },
        //     max: { x: Math.ceil(blockBounds.max.x), z: Math.ceil(blockBounds.max.z) },
        // };
        if (!cachedChunkImageBitmaps[scale]) return;
        let loadingImage: ImageData;
        let loadingPendingImage: ImageData;
        let noDataImage: ImageData;
        for (let x = roundedBounds.min.x; x <= roundedBounds.max.x; x++) {
            for (let y = roundedBounds.min.y; y <= roundedBounds.max.y; y++) {
                if (cachedChunkImageBitmaps[scale][x]?.[y]) continue;
                if (typeof LOADING_PENDING_CHUNK_IMAGE === "object") {
                    ctx.putImageData(
                        (loadingPendingImage ??= LOADING_PENDING_CHUNK_IMAGE.getImageData(scale, Date.now())),
                        (Number(x) - bounds.min.x) * scale,
                        (Number(y) - bounds.min.y) * scale
                    );
                }
                continue;
            }
        }
        // for (const x in cachedChunkColorData) {
        for (const x in cachedChunkImageBitmaps[scale]) {
            // Make sure it isn't one of the static non-numeric keys.
            if (isNaN(Number(x))) continue;
            if (Number(x) < roundedBounds.min.x || Number(x) > roundedBounds.max.x) continue;
            // if (!cachedChunkColorData[x]) continue;
            if (!cachedChunkImageBitmaps[scale][x]) continue;
            // for (const y in cachedChunkColorData[x]!) {
            for (const y in cachedChunkImageBitmaps[scale][x]) {
                if (Number(y) < roundedBounds.min.y || Number(y) > roundedBounds.max.y) continue;
                // if (!cachedChunkColorData[x][y]) continue;
                if (!cachedChunkImageBitmaps[scale][x]?.[y]) continue;
                const imageBitmap: ImageBitmap | "loading" | "no_data" | "error" = cachedChunkImageBitmaps[scale][x][y];
                if (imageBitmap === "loading") {
                    if (typeof LOADING_CHUNK_IMAGE === "object") {
                        ctx.putImageData(
                            (loadingImage ??= LOADING_CHUNK_IMAGE.getImageData(scale, Date.now())),
                            (Number(x) - bounds.min.x) * scale,
                            (Number(y) - bounds.min.y) * scale
                        );
                    }
                    // IDEA: Maybe add an option to add a special backround for chunks that are loading.
                    continue;
                }
                if (imageBitmap === "error") {
                    if (cachedChunkImageBitmaps[scale].fallback_error_chunk_image === "loading") continue;
                    ctx.drawImage(
                        cachedChunkImageBitmaps[scale].fallback_error_chunk_image,
                        (Number(x) - bounds.min.x) * scale,
                        (Number(y) - bounds.min.y) * scale,
                        scale,
                        scale
                    );
                    continue;
                }
                if (imageBitmap === "no_data") {
                    if (typeof NO_DATA_CHUNK_IMAGE === "object") {
                        ctx.putImageData(
                            (noDataImage ??= NO_DATA_CHUNK_IMAGE.getImageData(scale, Date.now())),
                            (Number(x) - bounds.min.x) * scale,
                            (Number(y) - bounds.min.y) * scale
                        );
                    }
                    // IDEA: Maybe add an option to add the transparent checkerboard background for chunks with no data.
                    continue;
                }
                ctx.drawImage(imageBitmap, (Number(x) - bounds.min.x) * scale, (Number(y) - bounds.min.y) * scale, scale, scale);
                // const colorData: Uint8Array | "loading" = cachedChunkColorData[x]![y]!;
                // const colorData: ImageData | "loading" = cachedChunkColorData[x]![y]!;
                // if (colorData === "loading") continue;
                // const chunkBlockBounds: { min: VectorXZ; max: VectorXZ } = {
                //     min: { x: Number(x) * 16, z: Number(y) * 16 },
                //     max: { x: Number(x) * 16 + 16, z: Number(y) * 16 + 16 },
                // };
                // // ~REVIEW: Maybe this should be <= instead of <.
                // for (let xB = chunkBlockBounds.min.x; xB < chunkBlockBounds.max.x; xB++) {
                //     // ~REVIEW: Maybe this should be <= instead of <.
                //     for (let zB = chunkBlockBounds.min.z; zB < chunkBlockBounds.max.z; zB++) {
                //         const index: number = offsetTo2DChunkBlockColorDataIndex({ x: xB, z: zB });
                //         if (isNaN(colorData[index + 0]!) || isNaN(colorData[index + 1]!) || isNaN(colorData[index + 2]!) || isNaN(colorData[index + 3]!)) {
                //             continue;
                //         }
                //         ctx.fillStyle = `rgba(${colorData[index + 0]},${colorData[index + 1]},${colorData[index + 2]},${colorData[index + 3]! / 255})`;
                //         const pixelBounds: { min: Vector2; max: Vector2 } = blockToPixelBounds({ x: xB, z: zB }, bounds, size, scale);
                //         ctx.fillRect(pixelBounds.min.x, pixelBounds.min.y, pixelBounds.max.x - pixelBounds.min.x, pixelBounds.max.y - pixelBounds.min.y);
                //     }
                // }
            }
        }
    }
    /** @deprecated */
    function drawCachedChunks_v2(
        ctx: CanvasRenderingContext2D,
        bounds: { min: Vector2; max: Vector2 },
        _blockBounds: { min: VectorXZ; max: VectorXZ },
        _size: { width: number; height: number },
        scale: number
    ): void {
        const scaleCache = cachedChunkImageBitmaps[scale];
        if (!scaleCache) return;

        const now = Date.now();

        const minX = Math.floor(bounds.min.x);
        const maxX = Math.ceil(bounds.max.x);
        const minY = Math.floor(bounds.min.y);
        const maxY = Math.ceil(bounds.max.y);

        let loadingPendingImage: ImageData | null = null;
        let loadingImage: ImageData | null = null;
        let noDataImage: ImageData | null = null;

        for (let x = minX; x <= maxX; x++) {
            const col = scaleCache[x];
            const screenX = (x - bounds.min.x) * scale;

            for (let y = minY; y <= maxY; y++) {
                const screenY = (y - bounds.min.y) * scale;

                const entry = col?.[y];
                if (!entry) {
                    if (typeof LOADING_PENDING_CHUNK_IMAGE === "object") {
                        loadingPendingImage ??= LOADING_PENDING_CHUNK_IMAGE.getImageData(scale, now);
                        ctx.putImageData(loadingPendingImage, screenX, screenY);
                    }
                    continue;
                }

                if (entry === "loading") {
                    if (typeof LOADING_CHUNK_IMAGE === "object") {
                        loadingImage ??= LOADING_CHUNK_IMAGE.getImageData(scale, now);
                        ctx.putImageData(loadingImage, screenX, screenY);
                    }
                    continue;
                }

                if (entry === "error") {
                    const fallback = scaleCache.fallback_error_chunk_image;
                    if (fallback !== "loading") {
                        ctx.drawImage(fallback, screenX, screenY, scale, scale);
                    }
                    continue;
                }

                if (entry === "no_data") {
                    if (typeof NO_DATA_CHUNK_IMAGE === "object") {
                        noDataImage ??= NO_DATA_CHUNK_IMAGE.getImageData(scale, now);
                        ctx.putImageData(noDataImage, screenX, screenY);
                    }
                    continue;
                }

                // Normal cached chunk
                ctx.drawImage(entry, screenX, screenY, scale, scale);
            }
        }
    }
    // const bgTile: ImageData = ((): ImageData => {
    //     const rawPixels: Uint8ClampedArray = new Uint8ClampedArray(16 * 16 * 4);
    //     const color: [r: number, g: number, b: number, a: number] = [...MAP_BACKGROUND_COLOR, 255];
    //     for (let i = 0; i < rawPixels.length; i += 4) rawPixels.set(color, i);
    //     return new ImageData(rawPixels, 16, 16);
    // })();
    /** @deprecated */
    function drawCachedChunks_v3(
        ctx: CanvasRenderingContext2D,
        bounds: { min: Vector2; max: Vector2 },
        _blockBounds: { min: VectorXZ; max: VectorXZ },
        size: { width: number; height: number },
        scale: number
    ): void {
        const tileSizePx: number = Math.max(1, Math.round(scale));

        const frameWidth: number = size.width;
        const frameHeight: number = size.height;

        const frame = new Uint8ClampedArray(frameWidth * frameHeight * 4);
        const now: number = Date.now();

        const loadingPendingTile: Uint8ClampedArray | null =
            typeof LOADING_PENDING_CHUNK_IMAGE === "object" ? LOADING_PENDING_CHUNK_IMAGE.getImageData(tileSizePx, now).data : null;

        const loadingTile: Uint8ClampedArray | null = typeof LOADING_CHUNK_IMAGE === "object" ? LOADING_CHUNK_IMAGE.getImageData(tileSizePx, now).data : null;

        const noDataTile: Uint8ClampedArray | null = typeof NO_DATA_CHUNK_IMAGE === "object" ? NO_DATA_CHUNK_IMAGE.getImageData(tileSizePx, now).data : null;

        const errorImageData: ImageData = fallbackErrorChunkImageData ?? generateErrorImageData();
        const errorTile: Uint8ClampedArray = scaleNearest(errorImageData.data, errorImageData.width, errorImageData.height, tileSizePx).data;

        const minChunkX: number = Math.floor(bounds.min.x);
        const maxChunkX: number = Math.ceil(bounds.max.x);
        const minChunkY: number = Math.floor(bounds.min.y);
        const maxChunkY: number = Math.ceil(bounds.max.y);

        const heightMapEnabled: boolean = props.dataStorageObject.worldEditor2D.heightmap;

        const HEIGHT_MAP_MODE = config.views.world.modeSettings["2D"].heightMapMode;
        const HEIGHT_MAP_DIFFERENCE_MODE_STRENGTH = config.views.world.modeSettings["2D"].heightMapDifferenceModeStrength;
        const HEIGHT_MAP_DIFFERENCE_MODE_MIN_TINT = config.views.world.modeSettings["2D"].heightMapDifferenceModeMinTint;
        const HEIGHT_MAP_DIFFERENCE_MODE_MAX_TINT = config.views.world.modeSettings["2D"].heightMapDifferenceModeMaxTint;

        for (let cx = minChunkX; cx <= maxChunkX; cx++) {
            const col = cachedChunkColorData.get(cx);
            if (!col) continue;

            for (let cy = minChunkY; cy <= maxChunkY; cy++) {
                const entry = col.get(cy);

                const chunkPixelX = (cx - bounds.min.x) * scale;
                const chunkPixelY = (cy - bounds.min.y) * scale;

                const chunkWidth = Math.floor((cx + 1 - bounds.min.x) * scale) - Math.floor((cx - bounds.min.x) * scale);
                const chunkHeight = Math.floor((cy + 1 - bounds.min.y) * scale) - Math.floor((cy - bounds.min.y) * scale);

                const baseX = Math.floor(chunkPixelX);
                const baseY = Math.floor(chunkPixelY);
                // UNDONE: This fixes the gaps but makes the chunks misaligned with the chunk grid and cursor.
                // const baseX = Math.round((cx - bounds.min.x) * tileSizePx);
                // const baseY = Math.round((cy - bounds.min.y) * tileSizePx);

                if (baseX + tileSizePx < 0 || baseY + tileSizePx < 0 || baseX >= frameWidth || baseY >= frameHeight) {
                    continue;
                }

                let src: Uint8ClampedArray | null = null;
                let applyHeightMap = false;
                let isChunk = false;
                let heightMapTintCache: number[] | undefined;

                if (!entry) {
                    src = loadingPendingTile;
                } else if (entry === "loading" || entry === "has_data" /* TEMP: The has_data and loading tiles should be different colors. */) {
                    src = loadingTile;
                } else if (entry === "no_data") {
                    src = noDataTile;
                } else if (entry === "error") {
                    src = errorTile;
                } else {
                    src = entry.imageData.data;
                    isChunk = true;
                    // OPTIMIZE: This needs to cache the height map tint values where they don't have to be recalculated every frame. Maybe it should also store a last modified time of the chunks above and to the left, so when those are updated, it can update the height map tint values.
                    if (heightMapEnabled) {
                        if (HEIGHT_MAP_MODE === "difference") {
                            if (entry.heightMap) {
                                applyHeightMap = true;
                                const heightMapTint: number[] = new Array<number>(256);
                                const minHeight: number = entry.heightRange ? entry.heightRange[0] : 0;
                                const aboveChunk = cachedChunkColorData.get(cx)?.get(cy - 1);
                                const aboveChunkExists = typeof aboveChunk === "object" && !!aboveChunk.heightMap;
                                const aboveChunkMinHeight = aboveChunkExists ? (aboveChunk.heightRange?.[0] ?? 0) : NaN;
                                const leftChunk = cachedChunkColorData.get(cx - 1)?.get(cy);
                                const leftChunkExists = typeof leftChunk === "object" && !!leftChunk.heightMap;
                                const leftChunkMinHeight = leftChunkExists ? (leftChunk.heightRange?.[0] ?? 0) : NaN;
                                for (let x = 0; x < 16; x++) {
                                    for (let z = 0; z < 16; z++) {
                                        const i = offsetTo2DChunkBlockDataIndex({ x, z });
                                        const currentY = entry.heightMap[i]! + minHeight;
                                        const aboveY =
                                            z === 0 ?
                                                aboveChunkExists ? aboveChunk.heightMap![offsetTo2DChunkBlockDataIndex({ x, z: 15 })]! + aboveChunkMinHeight
                                                :   currentY
                                            :   entry.heightMap[offsetTo2DChunkBlockDataIndex({ x, z: z - 1 })]! + minHeight;
                                        const leftY =
                                            x === 0 ?
                                                leftChunkExists ? leftChunk.heightMap![offsetTo2DChunkBlockDataIndex({ x: 15, z })]! + leftChunkMinHeight
                                                :   currentY
                                            :   entry.heightMap[offsetTo2DChunkBlockDataIndex({ x: x - 1, z })]! + minHeight;
                                        const aboveDiff = currentY - aboveY;
                                        const leftDiff = currentY - leftY;
                                        // const slope = aboveDiff + leftDiff;
                                        const slope_unlogged = Math.max(
                                            Math.min(Math.min(aboveDiff, leftDiff) * 1.5, Math.min(aboveDiff, leftDiff) * 0.5),
                                            Math.min(Math.max(Math.max(aboveDiff, leftDiff) * 1.5, Math.max(aboveDiff, leftDiff) * 0.5), aboveDiff + leftDiff)
                                        );
                                        const slope = (Math.log1p(Math.abs(slope_unlogged)) / Math.LN2) * Math.sign(slope_unlogged);
                                        const shade = 1 + slope * HEIGHT_MAP_DIFFERENCE_MODE_STRENGTH;
                                        heightMapTint[i] = Math.max(HEIGHT_MAP_DIFFERENCE_MODE_MIN_TINT, Math.min(HEIGHT_MAP_DIFFERENCE_MODE_MAX_TINT, shade));
                                    }
                                }
                                heightMapTintCache = heightMapTint;
                            }
                        } else if (HEIGHT_MAP_MODE === "normalized") {
                            if (entry.heightMap) {
                                applyHeightMap = true;
                                if (entry.heightRange) {
                                    const heightMapLength: number = entry.heightMap.length;
                                    const heightMapTint: number[] = new Array<number>(heightMapLength);
                                    const minHeight: number = entry.heightRange[0];
                                    const range: number = entry.heightRange[1] - minHeight;
                                    const strength = 0.9; // TODO (Important): Add a config option for this.
                                    for (let i = 0; i < heightMapLength; i++) {
                                        heightMapTint[i] =
                                            1 + ((applyHeightMap ? normalizeHeightValue(entry.heightMap[i]!, minHeight, range) : 0.5) - 0.5) * strength;
                                    }
                                    heightMapTintCache = heightMapTint;
                                } else {
                                    const heightMapLength: number = entry.heightMap.length;
                                    const normalizedHeightMap: number[] = new Array<number>(heightMapLength);
                                    const minHeight: number = 0;
                                    const range: number = 256;
                                    const strength = 0.9;
                                    for (let i = 0; i < heightMapLength; i++) {
                                        normalizedHeightMap[i] =
                                            1 + ((applyHeightMap ? normalizeHeightValue(entry.heightMap[i]!, minHeight, range) : 0.5) - 0.5) * strength;
                                    }
                                    heightMapTintCache = normalizedHeightMap;
                                }
                            }
                        }
                    }
                }

                if (!src) continue;

                if (isChunk) {
                    const sw = 16,
                        sh = 16;
                    const xRatio = sw / chunkWidth;
                    const yRatio = sh / chunkHeight;

                    for (let dy = 0; dy < chunkHeight; dy++) {
                        const dstY = baseY + dy;
                        if (dstY < 0 || dstY >= frameHeight) continue;

                        const srcY = Math.floor(dy * yRatio);
                        const rowOffset = dstY * frameWidth * 4;

                        for (let dx = 0; dx < chunkWidth; dx++) {
                            const dstX = baseX + dx;
                            if (dstX < 0 || dstX >= frameWidth) continue;

                            const srcX = Math.floor(dx * xRatio);

                            const sir = srcY * sw + srcX;
                            const si = sir * 4;
                            const di = rowOffset + dstX * 4;

                            const shade = heightMapEnabled ? heightMapTintCache![sir]! : 1;

                            frame[di] = src[si]! * shade;
                            frame[di + 1] = src[si + 1]! * shade;
                            frame[di + 2] = src[si + 2]! * shade;
                            frame[di + 3] = src[si + 3]! * shade;
                        }
                    }
                } else {
                    for (let dy = 0; dy < chunkHeight; dy++) {
                        const dstY = baseY + dy;
                        if (dstY < 0 || dstY >= frameHeight) continue;

                        const rowOffset = dstY * frameWidth * 4;
                        const srcRow = Math.floor((dy / chunkHeight) * tileSizePx) * tileSizePx * 4;

                        for (let dx = 0; dx < chunkWidth; dx++) {
                            const dstX = baseX + dx;
                            if (dstX < 0 || dstX >= frameWidth) continue;

                            const si = srcRow + dx * 4;
                            const di = rowOffset + dstX * 4;

                            frame[di] = src[si]!;
                            frame[di + 1] = src[si + 1]!;
                            frame[di + 2] = src[si + 2]!;
                            frame[di + 3] = src[si + 3]!;
                        }
                    }
                }
            }
        }

        const img = new ImageData(frame, frameWidth, frameHeight);
        ctx.putImageData(img, 0, 0);
    }

    let drawCachedChunks_v4_frameBuffer: ArrayBuffer = new ArrayBuffer(0);
    let drawCachedChunks_v4_screen32: Uint32Array<ArrayBuffer> = new Uint32Array(0);
    let drawCachedChunks_v4_screen8Clamped: Uint8ClampedArray<ArrayBuffer> = new Uint8ClampedArray(0);

    let drawCachedChunks_v4_heightMapRenderTypeSrcLastUsedColor: number = NaN;
    const drawCachedChunks_v4_heightMapRenderTypeSrcBuffer: ArrayBuffer = new ArrayBuffer(16 * 16 * 4);
    const drawCachedChunks_v4_heightMapRenderTypeSrc32: Uint32Array<ArrayBuffer> = new Uint32Array(drawCachedChunks_v4_heightMapRenderTypeSrcBuffer);
    const drawCachedChunks_v4_heightMapRenderTypeSrc8Clamped: Uint8ClampedArray<ArrayBuffer> = new Uint8ClampedArray(
        drawCachedChunks_v4_heightMapRenderTypeSrcBuffer
    );

    function drawCachedChunks_v4(
        ctx: CanvasRenderingContext2D,
        bounds: { min: Vector2; max: Vector2 },
        _blockBounds: { min: VectorXZ; max: VectorXZ },
        size: { width: number; height: number },
        scale: number
    ): void {
        const tileSizePx: number = Math.max(1, Math.round(scale));

        const frameWidth: number = size.width;
        const frameHeight: number = size.height;
        const totalPixels: number = frameWidth * frameHeight;

        if (drawCachedChunks_v4_frameBuffer.byteLength !== totalPixels * 4) {
            drawCachedChunks_v4_frameBuffer = new ArrayBuffer(totalPixels * 4);
            drawCachedChunks_v4_screen32 = new Uint32Array(drawCachedChunks_v4_frameBuffer);
            drawCachedChunks_v4_screen8Clamped = new Uint8ClampedArray(drawCachedChunks_v4_frameBuffer);
        }

        drawCachedChunks_v4_screen32.fill(0x00000000);

        // const frame = new Uint8ClampedArray(* 4);
        const frame: Uint32Array<ArrayBuffer> = drawCachedChunks_v4_screen32;
        const now: number = Date.now();

        const placeholderTileSize: number = Math.min(16, tileSizePx);

        const loadingPendingTile: Uint32Array<ArrayBuffer> | null =
            typeof LOADING_PENDING_CHUNK_IMAGE === "object" ? LOADING_PENDING_CHUNK_IMAGE.getUint32Array(placeholderTileSize, now) : null;

        const loadingTile: Uint32Array<ArrayBuffer> | null =
            typeof LOADING_CHUNK_IMAGE === "object" ? LOADING_CHUNK_IMAGE.getUint32Array(placeholderTileSize, now) : null;

        const noDataTile: Uint32Array<ArrayBuffer> | null =
            typeof NO_DATA_CHUNK_IMAGE === "object" ? NO_DATA_CHUNK_IMAGE.getUint32Array(placeholderTileSize, now) : null;

        // FIXME: The error image tile is broken, it does not properly adjust to the scale.
        const errorImageData: ImageData = fallbackErrorChunkImageData ?? generateErrorImageData();
        const errorTile: Uint8ClampedArray = scaleNearest(errorImageData.data, errorImageData.width, errorImageData.height, placeholderTileSize).data;

        const minChunkX: number = Math.floor(bounds.min.x);
        const maxChunkX: number = Math.ceil(bounds.max.x);
        const minChunkY: number = Math.floor(bounds.min.y);
        const maxChunkY: number = Math.ceil(bounds.max.y);

        const RENDER_TYPE = props.dataStorageObject.worldEditor2D.renderType;
        // TODO (Config - Important): Add a config option for this. Maybe have it be stored as a CSS color string and use color-rgba to convert it whenever it changes and cache it to a variable, or maybe just use the Spectrum color picker and store it as a single number.
        const HEIGHTMAP_RENDER_TYPE_BASE_COLOR: readonly [r: number, g: number, b: number, a: number] = [128, 128, 128, 255];
        const HEIGHTMAP_RENDER_TYPE_BASE_COLOR_NUM: number =
            (HEIGHTMAP_RENDER_TYPE_BASE_COLOR[3] << 24) |
            (HEIGHTMAP_RENDER_TYPE_BASE_COLOR[2] << 16) |
            (HEIGHTMAP_RENDER_TYPE_BASE_COLOR[1] << 8) |
            HEIGHTMAP_RENDER_TYPE_BASE_COLOR[0];

        if (RENDER_TYPE === "heightmap" && HEIGHTMAP_RENDER_TYPE_BASE_COLOR_NUM !== drawCachedChunks_v4_heightMapRenderTypeSrcLastUsedColor) {
            drawCachedChunks_v4_heightMapRenderTypeSrcLastUsedColor = HEIGHTMAP_RENDER_TYPE_BASE_COLOR_NUM;
            drawCachedChunks_v4_heightMapRenderTypeSrc32.fill(HEIGHTMAP_RENDER_TYPE_BASE_COLOR_NUM);
        }

        const heightMapEnabled: boolean = props.dataStorageObject.worldEditor2D.heightmap || RENDER_TYPE === "heightmap";
        const usePreShading: boolean = heightMapEnabled && scale >= 16;

        const HEIGHT_MAP_MODE = config.views.world.modeSettings["2D"].heightMapMode;
        const HEIGHT_MAP_DIFFERENCE_MODE_STRENGTH = config.views.world.modeSettings["2D"].heightMapDifferenceModeStrength;
        const HEIGHT_MAP_DIFFERENCE_MODE_MIN_TINT = config.views.world.modeSettings["2D"].heightMapDifferenceModeMinTint;
        const HEIGHT_MAP_DIFFERENCE_MODE_MAX_TINT = config.views.world.modeSettings["2D"].heightMapDifferenceModeMaxTint;

        const preShadeBuffer: ArrayBuffer | null = usePreShading ? new ArrayBuffer(16 * 16 * 4) : null;
        const preShade32: Uint32Array<ArrayBuffer> | null = usePreShading ? new Uint32Array(preShadeBuffer!) : null;
        for (let cx = minChunkX; cx <= maxChunkX; cx++) {
            const col = cachedChunkColorData.get(cx);

            if (!col && !loadingPendingTile) continue;

            const chunkPixelX = (cx - bounds.min.x) * scale;
            const chunkWidth = Math.floor((cx + 1 - bounds.min.x) * scale) - Math.floor((cx - bounds.min.x) * scale);
            const baseX = Math.floor(chunkPixelX);

            if (baseX + tileSizePx < 0 || baseX >= frameWidth) continue;

            if (!col) {
                for (let cy = minChunkY; cy <= maxChunkY; cy++) {
                    const chunkPixelY = (cy - bounds.min.y) * scale;

                    const baseY = Math.floor(chunkPixelY);

                    if (baseY + tileSizePx < 0 || baseY >= frameHeight) continue;

                    const chunkHeight = Math.floor((cy + 1 - bounds.min.y) * scale) - Math.floor((cy - bounds.min.y) * scale);

                    for (let dy = 0; dy < chunkHeight; dy++) {
                        const dstY = baseY + dy;
                        if (dstY < 0 || dstY >= frameHeight) continue;

                        const rowOffset = dstY * frameWidth;
                        const srcRow = Math.floor((dy / chunkHeight) * placeholderTileSize) * placeholderTileSize;

                        for (let dx = 0; dx < chunkWidth; dx++) {
                            const dstX = baseX + dx;
                            if (dstX < 0 || dstX >= frameWidth) continue;

                            const si = srcRow + Math.floor((dx / chunkWidth) * placeholderTileSize);
                            const di = rowOffset + dstX;

                            frame[di] = loadingPendingTile![si]!;
                        }
                    }
                }
                continue;
            }

            for (let cy = minChunkY; cy <= maxChunkY; cy++) {
                const entry = col.get(cy);

                const chunkPixelY = (cy - bounds.min.y) * scale;

                const baseY = Math.floor(chunkPixelY);

                if (baseY + tileSizePx < 0 || baseY >= frameHeight) continue;

                let src: Uint8ClampedArray | null = null;
                let src32: Uint32Array | null = null;
                let applyHeightMap = false;
                let isChunk = false;
                let skipSrcCheck = false;
                let heightMapTintCache: number[] | undefined;

                srcGetter: if (!entry) {
                    src32 = loadingPendingTile;
                } else if (
                    entry === "loading" ||
                    entry === "has_data" /* TEMP: The has_data and loading tiles should be different colors, maybe loading should be fading cyan. */
                ) {
                    src32 = loadingTile;
                } else if (entry === "no_data") {
                    src32 = noDataTile;
                } else if (entry === "error") {
                    src = errorTile;
                } else {
                    switch (RENDER_TYPE) {
                        case "biomes":
                            src = entry.imageData.data;
                            break;
                        case "blocks_accurate":
                        case "blocks_map":
                            // TODO
                            src = errorTile; // TEMP
                            break srcGetter;
                        case "heightmap":
                            if (!usePreShading) src = drawCachedChunks_v4_heightMapRenderTypeSrc8Clamped;
                            else skipSrcCheck = true; // This is handled by the pre-shading.
                            break;
                        default:
                            // TODO
                            src = errorTile; // TEMP
                            break srcGetter;
                    }
                    isChunk = true;
                    // OPTIMIZE: This needs to cache the height map tint values where they don't have to be recalculated every frame. Maybe it should also store a last modified time of the chunks above and to the left, so when those are updated, it can update the height map tint values.
                    if (heightMapEnabled) {
                        if (HEIGHT_MAP_MODE === "difference") {
                            if (entry.heightMap) {
                                applyHeightMap = true;
                                const heightMapTint: number[] = new Array<number>(256);
                                const minHeight: number = entry.heightRange ? entry.heightRange[0] : 0;
                                const aboveChunk = cachedChunkColorData.get(cx)?.get(cy - 1);
                                const aboveChunkExists = typeof aboveChunk === "object" && !!aboveChunk.heightMap;
                                const aboveChunkMinHeight = aboveChunkExists ? (aboveChunk.heightRange?.[0] ?? 0) : NaN;
                                const leftChunk = cachedChunkColorData.get(cx - 1)?.get(cy);
                                const leftChunkExists = typeof leftChunk === "object" && !!leftChunk.heightMap;
                                const leftChunkMinHeight = leftChunkExists ? (leftChunk.heightRange?.[0] ?? 0) : NaN;
                                for (let x = 0; x < 16; x++) {
                                    for (let z = 0; z < 16; z++) {
                                        const i = offsetTo2DChunkBlockDataIndex({ x, z });
                                        const currentY = entry.heightMap[i]! + minHeight;
                                        const aboveY =
                                            z === 0 ?
                                                aboveChunkExists ? aboveChunk.heightMap![offsetTo2DChunkBlockDataIndex({ x, z: 15 })]! + aboveChunkMinHeight
                                                :   currentY
                                            :   entry.heightMap[offsetTo2DChunkBlockDataIndex({ x, z: z - 1 })]! + minHeight;
                                        const leftY =
                                            x === 0 ?
                                                leftChunkExists ? leftChunk.heightMap![offsetTo2DChunkBlockDataIndex({ x: 15, z })]! + leftChunkMinHeight
                                                :   currentY
                                            :   entry.heightMap[offsetTo2DChunkBlockDataIndex({ x: x - 1, z })]! + minHeight;
                                        const aboveDiff = currentY - aboveY;
                                        const leftDiff = currentY - leftY;
                                        // const slope = aboveDiff + leftDiff;
                                        const slope_unlogged = Math.max(
                                            Math.min(Math.min(aboveDiff, leftDiff) * 1.5, Math.min(aboveDiff, leftDiff) * 0.5),
                                            Math.min(Math.max(Math.max(aboveDiff, leftDiff) * 1.5, Math.max(aboveDiff, leftDiff) * 0.5), aboveDiff + leftDiff)
                                        );
                                        const slope = (Math.log1p(Math.abs(slope_unlogged)) / Math.LN2) * Math.sign(slope_unlogged);
                                        const shade = 1 + slope * HEIGHT_MAP_DIFFERENCE_MODE_STRENGTH;
                                        heightMapTint[i] = Math.max(HEIGHT_MAP_DIFFERENCE_MODE_MIN_TINT, Math.min(HEIGHT_MAP_DIFFERENCE_MODE_MAX_TINT, shade));
                                    }
                                }
                                heightMapTintCache = heightMapTint;
                            }
                        } else if (HEIGHT_MAP_MODE === "normalized") {
                            if (entry.heightMap) {
                                applyHeightMap = true;
                                if (entry.heightRange) {
                                    const heightMapLength: number = entry.heightMap.length;
                                    const heightMapTint: number[] = new Array<number>(heightMapLength);
                                    const minHeight: number = entry.heightRange[0];
                                    const range: number = entry.heightRange[1] - minHeight;
                                    const strength = 0.9; // TODO (Important): Add a config option for this.
                                    for (let i = 0; i < heightMapLength; i++) {
                                        heightMapTint[i] =
                                            1 + ((applyHeightMap ? normalizeHeightValue(entry.heightMap[i]!, minHeight, range) : 0.5) - 0.5) * strength;
                                    }
                                    heightMapTintCache = heightMapTint;
                                } else {
                                    const heightMapLength: number = entry.heightMap.length;
                                    const normalizedHeightMap: number[] = new Array<number>(heightMapLength);
                                    const minHeight: number = 0;
                                    const range: number = 256;
                                    const strength = 0.9;
                                    for (let i = 0; i < heightMapLength; i++) {
                                        normalizedHeightMap[i] =
                                            1 + ((applyHeightMap ? normalizeHeightValue(entry.heightMap[i]!, minHeight, range) : 0.5) - 0.5) * strength;
                                    }
                                    heightMapTintCache = normalizedHeightMap;
                                }
                            }
                        }
                    }
                }

                if (!skipSrcCheck && !src && !src32) continue;

                const chunkHeight = Math.floor((cy + 1 - bounds.min.y) * scale) - Math.floor((cy - bounds.min.y) * scale);

                if (isChunk) {
                    const sw = 16,
                        sh = 16;
                    const xRatio = sw / chunkWidth;
                    const yRatio = sh / chunkHeight;

                    if (usePreShading) {
                        if (src) {
                            for (let sir = 0; sir < 256; sir++) {
                                // const packedPixel = src32[sir];
                                const shade = heightMapTintCache![sir]!;
                                const si = sir * 4;

                                // let r = ((packedPixel & 0x000000ff) * shade) | 0;
                                // if (r > 255) r = 255;
                                // else if (r < 0) r = 0;

                                // let g = (((packedPixel & 0x0000ff00) >> 8) * shade) | 0;
                                // if (g > 255) g = 255;
                                // else if (g < 0) g = 0;

                                // let b = (((packedPixel & 0x00ff0000) >> 16) * shade) | 0;
                                // if (b > 255) b = 255;
                                // else if (b < 0) b = 0;

                                // const a = (packedPixel & 0xff000000) >>> 24;

                                // if (globalThis.heightMapModeTest === 1) {
                                const s0 = src[si]!;
                                const s1 = src[si + 1]!;
                                const s2 = src[si + 2]!;
                                const maxVal = Math.max(s0, s1, s2);
                                const n1 = shade - 1;
                                const n2 = Math.abs(shade - 1);

                                let r: number = (s0 + n1 * (s0 + n2 * (maxVal - s0))) | 0;
                                if (r > 255) r = 255;
                                else if (r < 0) r = 0;

                                let g: number = (s1 + n1 * (s1 + n2 * (maxVal - s1))) | 0;
                                if (g > 255) g = 255;
                                else if (g < 0) g = 0;

                                let b: number = (s2 + n1 * (s2 + n2 * (maxVal - s2))) | 0;
                                if (b > 255) b = 255;
                                else if (b < 0) b = 0;

                                const a: number = src[si + 3]!;
                                // let a: number = (src[si + 3]! * shade) | 0;
                                // if (a > 255) a = 255;
                                // else if (a < 0) a = 0;

                                preShade32![sir] = (a << 24) | (b << 16) | (g << 8) | r;
                                // } else if (globalThis.heightMapModeTest === 2) {
                                //     let maxVal = Math.max(src[si]!, src[si + 1]!, src[si + 2]!);
                                //     let minVal = Math.min(src[si]!, src[si + 1]!, src[si + 2]!);
                                //     const modifier = (v: number): number => (shade * 128 - 128) * ((maxVal - 128) / 128 + 1);
                                //     let r: number = (src[si]! + modifier(src[si]!)) | 0;
                                //     if (r > 255) r = 255;
                                //     else if (r < 0) r = 0;

                                //     let g: number = (src[si + 1]! + modifier(src[si + 1]!)) | 0;
                                //     if (g > 255) g = 255;
                                //     else if (g < 0) g = 0;

                                //     let b: number = (src[si + 2]! + modifier(src[si + 2]!)) | 0;
                                //     if (b > 255) b = 255;
                                //     else if (b < 0) b = 0;

                                //     const a: number = src[si + 3]!;
                                //     // let a: number = (src[si + 3]! * shade) | 0;
                                //     // if (a > 255) a = 255;
                                //     // else if (a < 0) a = 0;

                                //     preShade32![sir] = (a << 24) | (b << 16) | (g << 8) | r;
                                // } else {
                                //     let r: number = (src[si]! * shade) | 0;
                                //     if (r > 255) r = 255;
                                //     else if (r < 0) r = 0;

                                //     let g: number = (src[si + 1]! * shade) | 0;
                                //     if (g > 255) g = 255;
                                //     else if (g < 0) g = 0;

                                //     let b: number = (src[si + 2]! * shade) | 0;
                                //     if (b > 255) b = 255;
                                //     else if (b < 0) b = 0;

                                //     const a: number = src[si + 3]!;
                                //     // let a: number = (src[si + 3]! * shade) | 0;
                                //     // if (a > 255) a = 255;
                                //     // else if (a < 0) a = 0;

                                //     preShade32![sir] = (a << 24) | (b << 16) | (g << 8) | r;
                                // }
                            }
                        } else if (src32) {
                            // TODO
                        } else {
                            for (let sir = 0; sir < 256; sir++) {
                                const shade = heightMapTintCache![sir]!;

                                const s0 = HEIGHTMAP_RENDER_TYPE_BASE_COLOR[0];
                                const s1 = HEIGHTMAP_RENDER_TYPE_BASE_COLOR[1];
                                const s2 = HEIGHTMAP_RENDER_TYPE_BASE_COLOR[2];
                                const maxVal = Math.max(s0, s1, s2);
                                const n1 = shade - 1;
                                const n2 = Math.abs(shade - 1);

                                let r: number = (s0 + n1 * (s0 + n2 * (maxVal - s0))) | 0;
                                if (r > 255) r = 255;
                                else if (r < 0) r = 0;

                                let g: number = (s1 + n1 * (s1 + n2 * (maxVal - s1))) | 0;
                                if (g > 255) g = 255;
                                else if (g < 0) g = 0;

                                let b: number = (s2 + n1 * (s2 + n2 * (maxVal - s2))) | 0;
                                if (b > 255) b = 255;
                                else if (b < 0) b = 0;

                                // let r: number = (HEIGHTMAP_RENDER_TYPE_BASE_COLOR[0] * shade) | 0;
                                // if (r > 255) r = 255;
                                // else if (r < 0) r = 0;

                                // let g: number = (HEIGHTMAP_RENDER_TYPE_BASE_COLOR[1] * shade) | 0;
                                // if (g > 255) g = 255;
                                // else if (g < 0) g = 0;

                                // let b: number = (HEIGHTMAP_RENDER_TYPE_BASE_COLOR[2] * shade) | 0;
                                // if (b > 255) b = 255;
                                // else if (b < 0) b = 0;

                                const a: number = HEIGHTMAP_RENDER_TYPE_BASE_COLOR[3];
                                // let a: number = (src[si + 3]! * shade) | 0;
                                // if (a > 255) a = 255;
                                // else if (a < 0) a = 0;

                                preShade32![sir] = (a << 24) | (b << 16) | (g << 8) | r;
                            }
                        }
                    } else if (!src) continue; // TEMP

                    for (let dy = 0; dy < chunkHeight; dy++) {
                        const dstY = baseY + dy;
                        if (dstY < 0 || dstY >= frameHeight) continue;

                        const srcY = Math.floor(dy * yRatio);
                        const rowOffset = dstY * frameWidth;

                        for (let dx = 0; dx < chunkWidth; dx++) {
                            const dstX = baseX + dx;
                            if (dstX < 0 || dstX >= frameWidth) continue;

                            const srcX = Math.floor(dx * xRatio);

                            const sir = srcY * sw + srcX;
                            const si = sir * 4;
                            const di = rowOffset + dstX;
                            if (usePreShading) {
                                frame[di] = preShade32![sir]!;
                            } else if (heightMapEnabled) {
                                const shade = heightMapEnabled ? heightMapTintCache![sir]! : 1;

                                const s0 = src![si]!;
                                const s1 = src![si + 1]!;
                                const s2 = src![si + 2]!;
                                const maxVal = Math.max(s0, s1, s2);
                                const n1 = shade - 1;
                                const n2 = Math.abs(shade - 1);

                                let r: number = (s0 + n1 * (s0 + n2 * (maxVal - s0))) | 0;
                                if (r > 255) r = 255;
                                else if (r < 0) r = 0;

                                let g: number = (s1 + n1 * (s1 + n2 * (maxVal - s1))) | 0;
                                if (g > 255) g = 255;
                                else if (g < 0) g = 0;

                                let b: number = (s2 + n1 * (s2 + n2 * (maxVal - s2))) | 0;
                                if (b > 255) b = 255;
                                else if (b < 0) b = 0;

                                // let r: number = (src![si]! * shade) | 0;
                                // if (r > 255) r = 255;
                                // else if (r < 0) r = 0;

                                // let g: number = (src![si + 1]! * shade) | 0;
                                // if (g > 255) g = 255;
                                // else if (g < 0) g = 0;

                                // let b: number = (src![si + 2]! * shade) | 0;
                                // if (b > 255) b = 255;
                                // else if (b < 0) b = 0;

                                const a: number = src![si + 3]!;
                                // let a: number = (src[si + 3]! * shade) | 0;
                                // if (a > 255) a = 255;
                                // else if (a < 0) a = 0;

                                frame[di] = (a << 24) | (b << 16) | (g << 8) | r;
                            } else {
                                frame[di] =
                                    (src![si + 3]! << 24) | // a
                                    (src![si + 2]! << 16) | // b
                                    (src![si + 1]! << 8) | // g
                                    src![si]!; // r
                            }
                        }
                    }
                } else if (src) {
                    for (let dy = 0; dy < chunkHeight; dy++) {
                        const dstY = baseY + dy;
                        if (dstY < 0 || dstY >= frameHeight) continue;

                        const rowOffset = dstY * frameWidth;
                        const srcRow = Math.floor((dy / chunkHeight) * placeholderTileSize) * placeholderTileSize * 4;

                        for (let dx = 0; dx < chunkWidth; dx++) {
                            const dstX = baseX + dx;
                            if (dstX < 0 || dstX >= frameWidth) continue;

                            const si = srcRow + Math.floor((dx / chunkWidth) * placeholderTileSize) * 4;
                            const di = rowOffset + dstX;

                            frame[di] =
                                (src[si + 3]! << 24) | // a
                                (src[si + 2]! << 16) | // b
                                (src[si + 1]! << 8) | // g
                                src[si]!; // r
                        }
                    }
                } else {
                    for (let dy = 0; dy < chunkHeight; dy++) {
                        const dstY = baseY + dy;
                        if (dstY < 0 || dstY >= frameHeight) continue;

                        const rowOffset = dstY * frameWidth;
                        const srcRow = Math.floor((dy / chunkHeight) * placeholderTileSize) * placeholderTileSize;

                        for (let dx = 0; dx < chunkWidth; dx++) {
                            const dstX = baseX + dx;
                            if (dstX < 0 || dstX >= frameWidth) continue;

                            const si = srcRow + Math.floor((dx / chunkWidth) * placeholderTileSize);
                            const di = rowOffset + dstX;

                            frame[di] = src32![si]!;
                        }
                    }
                }
            }
        }

        const img = new ImageData(drawCachedChunks_v4_screen8Clamped, frameWidth, frameHeight);
        ctx.putImageData(img, 0, 0);
    }

    /** @deprecated */
    async function loadChunkImageBitmapsInBounds(bounds: { min: Vector2; max: Vector2 }, scale: number): Promise<void> {
        bounds = { min: { x: Math.floor(bounds.min.x), y: Math.floor(bounds.min.y) }, max: { x: Math.ceil(bounds.max.x), y: Math.ceil(bounds.max.y) } };
        const hasMaxParallelizationLimit: boolean = Number.isFinite(config.views.world.modeSettings["2D"].maxParallelImageBitmapCreations);
        for (let x = bounds.min.x; x < bounds.max.x; x++) {
            for (let y = bounds.min.y; y < bounds.max.y; y++) {
                const chunkColorData: { imageData: ImageData; biomeData: Int32Array } | "loading" | "has_data" | "no_data" | "error" | undefined =
                    cachedChunkColorData.get(x)?.get(y);
                if (!chunkColorData || chunkColorData === "has_data") continue;
                if (chunkColorData === "loading") continue;

                if (cachedChunkImageBitmaps[scale]?.[x]?.[y] === "loading" && !config.views.world.modeSettings["2D"].parallelizeImageBitmapCreation) break;
                if (chunkImageBitmapIsLoadingWithNoParallelization && !config.views.world.modeSettings["2D"].parallelizeImageBitmapCreation) break;
                if (
                    config.views.world.modeSettings["2D"].parallelizeImageBitmapCreation &&
                    hasMaxParallelizationLimit &&
                    (currentParallelLoadingImageBitmaps[scale]?.length ?? 0) >= config.views.world.modeSettings["2D"].maxParallelImageBitmapCreations
                ) {
                    break;
                }

                if (cachedChunkImageBitmaps[scale]?.[x]?.[y]) continue;
                if (
                    config.views.world.modeSettings["2D"].parallelizeImageBitmapCreation &&
                    hasMaxParallelizationLimit &&
                    currentParallelLoadingImageBitmaps[scale]?.includes(`${x},${y}`)
                ) {
                    continue;
                }

                if (!cachedChunkImageBitmaps[scale]) {
                    cachedChunkImageBitmaps[scale] ??= {
                        fallback_error_chunk_image: "loading",
                        // loading_chunk_image: "loading",
                        // no_data_chunk_image: "loading",
                    };
                    if (FALLBACK_ERROR_CHUNK_IMAGE instanceof Blob) {
                        createImageBitmap(FALLBACK_ERROR_CHUNK_IMAGE, {
                            resizeQuality: "pixelated",
                            resizeWidth: scale,
                            resizeHeight: scale,
                        })
                            .then((imageBitmap: ImageBitmap): void => {
                                if (!cachedChunkImageBitmaps[scale]) return;
                                cachedChunkImageBitmaps[scale].fallback_error_chunk_image = imageBitmap;
                            })
                            .catch((error: unknown): void => {
                                console.error("Error converting fallback error chunk image to image bitmap:", error);
                                void createImageBitmap(generateErrorImageData(), {
                                    resizeQuality: "pixelated",
                                    resizeWidth: scale,
                                    resizeHeight: scale,
                                }).then((imageBitmap: ImageBitmap): void => {
                                    if (!cachedChunkImageBitmaps[scale]) return;
                                    cachedChunkImageBitmaps[scale].fallback_error_chunk_image = imageBitmap;
                                });
                            });
                    } else {
                        void createImageBitmap(generateErrorImageData(), {
                            resizeQuality: "pixelated",
                            resizeWidth: scale,
                            resizeHeight: scale,
                        }).then((imageBitmap: ImageBitmap): void => {
                            if (!cachedChunkImageBitmaps[scale]) return;
                            cachedChunkImageBitmaps[scale].fallback_error_chunk_image = imageBitmap;
                        });

                        // async function generateErrorImageLoop() {
                        //     while (true) {
                        //         const imageBitmap: ImageBitmap = await createImageBitmap(generateErrorImageData(), {
                        //             resizeQuality: "pixelated",
                        //             resizeWidth: scale,
                        //             resizeHeight: scale,
                        //         });
                        //         if (!cachedChunkImageBitmaps[scale]) return;
                        //         cachedChunkImageBitmaps[scale].fallback_error_chunk_image = imageBitmap;
                        //         await new Promise((resolve: (value: never) => void): void => void setTimeout(resolve, 10));
                        //     }
                        // }
                        // generateErrorImageLoop();
                    }
                }
                cachedChunkImageBitmaps[scale][x] ??= {};

                if (chunkColorData === "error" || chunkColorData === "no_data") {
                    cachedChunkImageBitmaps[scale][x]![y] = chunkColorData;
                    continue;
                }

                if (!config.views.world.modeSettings["2D"].parallelizeImageBitmapCreation) chunkImageBitmapIsLoadingWithNoParallelization = true;
                else if (hasMaxParallelizationLimit) (currentParallelLoadingImageBitmaps[scale] ??= []).push(`${x},${y}`);
                cachedChunkImageBitmaps[scale][x]![y] = "loading";

                if (config.views.world.modeSettings["2D"].parallelizeImageBitmapCreation) {
                    createImageBitmap(chunkColorData.imageData, { resizeQuality: "pixelated", resizeWidth: scale, resizeHeight: scale })
                        .then((imageBitmap: ImageBitmap): void => {
                            if (!cachedChunkImageBitmaps[scale]?.[x]?.[y]) return;
                            cachedChunkImageBitmaps[scale][x]![y] = imageBitmap;
                        })
                        .catch((error: unknown): void => {
                            console.error("Error converting chunk image to image bitmap:", error, "Chunk:", { x, y }, "Scale:", scale);
                            if (!cachedChunkImageBitmaps[scale]?.[x]?.[y]) return;
                            cachedChunkImageBitmaps[scale][x]![y] = "error";
                        })
                        .finally((): void => {
                            removeFromLoadingImageBitmapsList: if (currentParallelLoadingImageBitmaps[scale]) {
                                const entryIndex: number = currentParallelLoadingImageBitmaps[scale].indexOf(`${x},${y}`);
                                if (entryIndex === -1) break removeFromLoadingImageBitmapsList;
                                currentParallelLoadingImageBitmaps[scale].splice(entryIndex, 1);
                            }
                        });
                } else {
                    try {
                        const imageBitmap: ImageBitmap = await createImageBitmap(chunkColorData.imageData, {
                            resizeQuality: "pixelated",
                            resizeWidth: scale,
                            resizeHeight: scale,
                        });
                        if (!chunkImageBitmapIsLoadingWithNoParallelization) return;
                        if (!cachedChunkImageBitmaps[scale]?.[x]?.[y]) return;
                        cachedChunkImageBitmaps[scale][x]![y] = imageBitmap;
                    } catch (e) {
                        console.error("Error converting chunk image to image bitmap:", e, "Chunk:", { x, y }, "Scale:", scale);
                        if (!cachedChunkImageBitmaps[scale]?.[x]?.[y]) return;
                        cachedChunkImageBitmaps[scale][x]![y] = "error";
                    } finally {
                        chunkImageBitmapIsLoadingWithNoParallelization = false;
                    }
                }
            }
        }
    }
    async function loadChunksInBounds(bounds: { min: Vector2; max: Vector2 }): Promise<void> {
        bounds = { min: { x: Math.floor(bounds.min.x), y: Math.floor(bounds.min.y) }, max: { x: Math.ceil(bounds.max.x), y: Math.ceil(bounds.max.y) } };
        const hasMaxParallelizationLimit: boolean = Number.isFinite(config.views.world.modeSettings["2D"].maxParallelLoadingChunks);
        for (let x = bounds.min.x; x < bounds.max.x; x++) {
            if (!cachedChunkColorData.has(x)) cachedChunkColorData.set(x, new Map());
            const col = cachedChunkColorData.get(x)!;
            for (let y = bounds.min.y; y < bounds.max.y; y++) {
                let colYValue = col.get(y);
                if (!colYValue) {
                    switch (
                        checkChunkForBiomeColorData({
                            x,
                            z: y,
                            dimension: props.dataStorageObject.worldEditor2D.dimension,
                        })
                    ) {
                        case true:
                            col.set(y, "has_data");
                            break;
                        case false:
                            col.set(y, "no_data");
                            continue;
                        case null:
                            break;
                        // no default
                    }
                }
                if (colYValue === "no_data") continue;
                if (colYValue === "loading" && !config.views.world.modeSettings["2D"].parallelizeChunkLoading) break;
                if (chunkColorDataIsLoadingWithNoParallelization && !config.views.world.modeSettings["2D"].parallelizeChunkLoading) break;
                if (
                    config.views.world.modeSettings["2D"].parallelizeChunkLoading &&
                    hasMaxParallelizationLimit &&
                    currentParallelLoadingChunks.size >= config.views.world.modeSettings["2D"].maxParallelLoadingChunks
                ) {
                    continue;
                }

                if (colYValue !== "has_data") continue;
                if (
                    config.views.world.modeSettings["2D"].parallelizeChunkLoading &&
                    hasMaxParallelizationLimit &&
                    currentParallelLoadingChunks.has(`${x},${y}`)
                ) {
                    continue;
                }

                if (!config.views.world.modeSettings["2D"].parallelizeChunkLoading) chunkColorDataIsLoadingWithNoParallelization = true;
                else if (hasMaxParallelizationLimit) currentParallelLoadingChunks.add(`${x},${y}`);
                col.set(y, (colYValue = "loading"));

                {
                    /**
                     * Loads the color and biome data for this chunk.
                     *
                     * @returns A promise that resolves when the color and biome data is loaded.
                     *
                     * @throws {unknown} If an error occurs.
                     */
                    async function loadChunkColorData(): Promise<void> {
                        const biomeColorData: {
                            colorData: Uint8ClampedArray;
                            biomeData: Int32Array;
                            heightMap?: Uint16Array;
                            heightRange?: [min: number, max: number] | null;
                        } | null = await getChunkBiomeColorData({
                            x,
                            z: y,
                            dimension: props.dataStorageObject.worldEditor2D.dimension,
                        });
                        if (col !== cachedChunkColorData.get(x)) return;
                        if (!col.get(y)) return;
                        if (biomeColorData === null) {
                            col.set(y, "no_data");
                            return;
                        }
                        col.set(y, {
                            imageData: new ImageData(biomeColorData.colorData, 16, 16),
                            biomeData: biomeColorData.biomeData,
                            ...("heightMap" in biomeColorData && { heightMap: biomeColorData.heightMap }),
                            ...("heightRange" in biomeColorData && { heightRange: biomeColorData.heightRange }),
                        });
                    }

                    if (config.views.world.modeSettings["2D"].parallelizeChunkLoading) {
                        loadChunkColorData()
                            .catch((error: unknown): void => {
                                console.error("Error loading chunk color data:", error, "Chunk:", { x, y });
                                if (col !== cachedChunkColorData.get(x)) return;
                                col.set(y, "error");
                            })
                            .finally((): void => {
                                currentParallelLoadingChunks.delete(`${x},${y}`);
                            });
                    } else {
                        try {
                            await loadChunkColorData();
                            if (col !== cachedChunkColorData.get(x)) break;
                            if (!chunkColorDataIsLoadingWithNoParallelization) return;
                            // const chunkColorData = new Uint8ClampedArray(16 * 16 * 4);
                            // const columnColors: [r: number, g: number, b: number, a: number][] = [
                            //     [255, 0, 0, 255],
                            //     [0, 255, 0, 255],
                            //     [0, 0, 255, 255],
                            //     [255, 255, 0, 255],
                            //     [255, 0, 255, 255],
                            //     [0, 255, 255, 255],
                            //     [255, 255, 255, 255],
                            //     [0, 0, 0, 255],
                            //     [128, 128, 128, 255],
                            //     [192, 192, 192, 255],
                            //     [64, 64, 64, 255],
                            //     [96, 96, 96, 255],
                            //     [32, 32, 32, 255],
                            //     [48, 48, 48, 255],
                            //     [16, 16, 16, 255],
                            //     [24, 24, 24, 255],
                            // ];
                            // for (let x = 0; x < 16; x++) {
                            //     for (let z = 0; z < 16; z++) {
                            //         const index: number = offsetTo2DChunkBlockColorDataIndex({ x, z });
                            //         [chunkColorData[index], chunkColorData[index + 1], chunkColorData[index + 2], chunkColorData[index + 3]] = columnColors[x]!;
                            //     }
                            // }
                            // // col[y] = chunkColorData;
                            // col[y] = new ImageData(chunkColorData, 16, 16);
                        } catch (e) {
                            console.error("Error loading chunk color data:", e, "Chunk:", { x, y });
                            if (col !== cachedChunkColorData.get(x)) break;
                            col.set(y, "error");
                        } finally {
                            chunkColorDataIsLoadingWithNoParallelization = false;
                        }
                    }
                }
            }
        }
    }
    function reloadMap(reloadStaticDBKeysAndLevelDat: boolean, rerenderMode: "rerenderContents" | "renderFrame"): void {
        lastMapDrawCall = 0;
        cachedChunkColorData.clear();
        cachedChunkImageBitmaps = {};
        chunkColorDataIsLoadingWithNoParallelization = false;
        currentParallelLoadingChunks.clear();
        chunkImageBitmapIsLoadingWithNoParallelization = false;
        currentParallelLoadingImageBitmaps = [];
        lastMapPositionDetails = undefined;
        mapReset = true;
        if (reloadStaticDBKeysAndLevelDat) {
            levelChunkMetaDataDictionary = undefined;
            void loadLevelChunkMetaDataDictionary();
            dimensionNameIdTable = undefined;
            void loadDimensionNameIdTable();
            biomeIdsTable = undefined;
            void loadBiomeIdsTable();
            portalRecords = undefined;
            void loadPortalRecords();
            playerDataEntries = undefined;
            // It is not necessary to run loadPlayerDataEntries() here as that is done automatically when level.dat finishes attempting to load.
            unloadLevelDatData();
            void loadNeededDataFromLevelDat();
        }
        if (rerenderMode === "rerenderContents") contentsInteractionRef.current?.rerenderContents();
        else if (rerenderMode === "renderFrame") engineRef.current?.render();
    }
    function rerenderMap(): boolean {
        if (!contentsInteractionRef.current) return false;
        contentsInteractionRef.current.rerenderContents();
        return true;
    }
    function renderPortalsOnMap(currentScale: number, unrender = false): boolean {
        if (!engineRef.current) return false;
        if (!engineRef.current.images) return false;
        if (!engineRef.current.isReady) return false;
        engineRef.current.clearLayer(MAP_LAYERS.portalsOverlay);
        if (unrender) return true;
        if (!MAP_ICONS.portalIconImage) return false;
        if (MAP_ICONS.portalIconImage === "loading") return false;
        if (MAP_ICONS.portalIconImage === "error") return false;
        if (portalRecords === "no_data") return true;
        if (typeof portalRecords !== "object") return false;
        if (!portalRecords.value.data?.value.PortalRecords?.value.value) return false;
        const currentDimension: number = dimensionVectorDimensionToInt(props.dataStorageObject.worldEditor2D.dimension);
        const portalsInCurrentDimension = portalRecords.value.data.value.PortalRecords.value.value.filter(
            (portalRecord): boolean => portalRecord.DimId?.value === currentDimension
        );
        const portalImages: WorldEditor2DMapImageItem[] = [];
        for (const portal of portalsInCurrentDimension) {
            if (portal.DimId === undefined) continue;
            if (portal.TpX === undefined) continue;
            if (portal.TpY === undefined) continue;
            if (portal.TpZ === undefined) continue;
            portalImages.push({
                img: MAP_ICONS.portalIconImage,
                // The `- 7.5` fixes portals not being positioned correctly on the map.
                x: Math.floor(((portal.TpX.value - 7.5) / 16) * currentScale) / currentScale,
                y: Math.floor(((portal.TpZ.value - 7.5) / 16) * currentScale) / currentScale,
                size: 30 / currentScale,
                meta: {
                    type: "portal",
                    value: portal,
                },
            });
        }
        if (portalImages.length === 0) return true;
        engineRef.current.drawImage(portalImages, MAP_LAYERS.portalsOverlay);
        return true;
    }
    function renderPlayersOnMap(currentScale: number, unrender = false): boolean {
        if (!engineRef.current) return false;
        if (!engineRef.current.images) return false;
        if (!engineRef.current.isReady) return false;
        engineRef.current.clearLayer(MAP_LAYERS.playersOverlay);
        if (unrender) return true;
        if (!MAP_ICONS.playerDatIconImage) return false;
        if (MAP_ICONS.playerDatIconImage === "loading") return false;
        if (MAP_ICONS.playerDatIconImage === "error") return false;
        if (!MAP_ICONS.lanPlayerDatIconImage) return false;
        if (MAP_ICONS.lanPlayerDatIconImage === "loading") return false;
        if (MAP_ICONS.lanPlayerDatIconImage === "error") return false;
        if (!MAP_ICONS.levelDatPlayerIconImage) return false;
        if (MAP_ICONS.levelDatPlayerIconImage === "loading") return false;
        if (MAP_ICONS.levelDatPlayerIconImage === "error") return false;
        if (!MAP_ICONS.legacyConsolePlayerIconImage) return false;
        if (MAP_ICONS.legacyConsolePlayerIconImage === "loading") return false;
        if (MAP_ICONS.legacyConsolePlayerIconImage === "error") return false;
        if (!MAP_ICONS.legacyPlayerIconImage) return false;
        if (MAP_ICONS.legacyPlayerIconImage === "loading") return false;
        if (MAP_ICONS.legacyPlayerIconImage === "error") return false;
        if (!MAP_ICONS.playerServerIconImage) return false;
        if (MAP_ICONS.playerServerIconImage === "loading") return false;
        if (MAP_ICONS.playerServerIconImage === "error") return false;
        if (playerDataEntries === "no_data") return true;
        if (typeof playerDataEntries !== "object") return false;
        const currentDimension: number = dimensionVectorDimensionToInt(props.dataStorageObject.worldEditor2D.dimension);
        const playersInCurrentDimension = playerDataEntries.filter((player): boolean => {
            switch (player.playerType) {
                case "PlayerDat":
                    return currentDimension === 0;
                case "LANPlayerDat":
                case "LevelDatPlayer":
                    return [0, 1, 2].includes(player.serverValue.value.Dimension?.value) ?
                            player.serverValue.value.Dimension.value === currentDimension
                        :   currentDimension === 0;
                case "LegacyConsolePlayer":
                    // TEST: See if maybe if you have a VERY old legacy console version that if you upgrade the world maybe the dimension won't be present. The `?? 0` below is temporary until this is tested.
                    return (player.serverValue.value.DimensionId?.value ?? 0) /* TEMP */ === currentDimension; // FIXME: Fix this once a schema is added for LegacyConsolePlayer.
                case "LegacyPlayer":
                    return player.serverValue.value.DimensionId?.value === currentDimension; // TODO: Merge this with the PlayerServer case below once a schema is added for LegacyPlayer.
                case "PlayerServer":
                    return player.serverValue.value.DimensionId?.value === currentDimension;
                default:
                    return false;
            }
        });
        const playerImages: WorldEditor2DMapImageItem[] = [];
        for (const player of playersInCurrentDimension) {
            switch (player.playerType) {
                case "PlayerDat":
                    // IDEA: Maybe add a way to display the player's skin's head texture.
                    if (player.serverValue.value.Pos?.type !== "list") continue;
                    if (player.serverValue.value.Pos.value.type !== "float") continue;
                    if (player.serverValue.value.Pos.value.value.length < 3) continue;
                    playerImages.push({
                        img: MAP_ICONS.playerDatIconImage,
                        // The `- 8` fixes it not being positioned correctly on the map.
                        x: Math.floor(((player.serverValue.value.Pos.value.value[0] - 8) / 16) * currentScale) / currentScale,
                        y: Math.floor(((player.serverValue.value.Pos.value.value[2] - 8) / 16) * currentScale) / currentScale,
                        size: 24 / currentScale,
                        opacity: player.newerDataAvailableForPlayer ? 0.6 : 1,
                        meta: player,
                    });
                    break;
                case "LANPlayerDat":
                    // IDEA: Maybe add a way to display the player's skin's head texture.
                    if (player.serverValue.value.Pos?.type !== "list") continue;
                    if (player.serverValue.value.Pos.value.type !== "float") continue;
                    if (player.serverValue.value.Pos.value.value.length < 3) continue;
                    playerImages.push({
                        img: MAP_ICONS.lanPlayerDatIconImage,
                        // The `- 8` fixes it not being positioned correctly on the map.
                        x: Math.floor(((player.serverValue.value.Pos.value.value[0] - 8) / 16) * currentScale) / currentScale,
                        y: Math.floor(((player.serverValue.value.Pos.value.value[2] - 8) / 16) * currentScale) / currentScale,
                        size: 24 / currentScale,
                        opacity: player.newerDataAvailableForPlayer ? 0.6 : 1,
                        meta: player,
                    });
                    break;
                case "LevelDatPlayer":
                    // IDEA: Maybe add a way to display the player's skin's head texture.
                    if (player.serverValue.value.Pos?.type !== "list") continue;
                    if (player.serverValue.value.Pos.value.type !== "float") continue;
                    if (player.serverValue.value.Pos.value.value.length < 3) continue;
                    playerImages.push({
                        img: MAP_ICONS.levelDatPlayerIconImage,
                        // The `- 8` fixes it not being positioned correctly on the map.
                        x: Math.floor(((player.serverValue.value.Pos.value.value[0] - 8) / 16) * currentScale) / currentScale,
                        y: Math.floor(((player.serverValue.value.Pos.value.value[2] - 8) / 16) * currentScale) / currentScale,
                        size: 24 / currentScale,
                        opacity: player.newerDataAvailableForPlayer ? 0.6 : 1,
                        meta: player,
                    });
                    break;
                case "LegacyConsolePlayer":
                    {
                        function fakeAssertIsCompound(value: unknown): asserts value is NBT.Compound {
                            void value;
                        }
                        fakeAssertIsCompound(player.serverValue);
                        // IDEA: Maybe add a way to display the player's skin's head texture.
                        if (player.serverValue.value.Pos?.type !== "list") continue;
                        if (player.serverValue.value.Pos.value.type !== "float") continue;
                        if (player.serverValue.value.Pos.value.value.length < 3) continue;
                        playerImages.push({
                            img: MAP_ICONS.legacyConsolePlayerIconImage,
                            // The `- 8` fixes it not being positioned correctly on the map.
                            x: Math.floor((((player.serverValue.value.Pos.value.value[0] as number) /* TEMP */ - 8) / 16) * currentScale) / currentScale,
                            y: Math.floor((((player.serverValue.value.Pos.value.value[2] as number) /* TEMP */ - 8) / 16) * currentScale) / currentScale,
                            size: 24 / currentScale,
                            opacity: player.newerDataAvailableForPlayer ? 0.6 : 1,
                            meta: player,
                        });
                    }
                    break;
                case "LegacyPlayer":
                    // IDEA: Maybe add a way to display the player's skin's head texture.
                    if (player.serverValue.value.Pos?.type !== "list") continue;
                    if (player.serverValue.value.Pos.value.type !== "float") continue;
                    if (player.serverValue.value.Pos.value.value.length < 3) continue;
                    playerImages.push({
                        img: MAP_ICONS.legacyPlayerIconImage,
                        // The `- 8` fixes it not being positioned correctly on the map.
                        x: Math.floor((((player.serverValue.value.Pos.value.value[0] as number) /* TEMP */ - 8) / 16) * currentScale) / currentScale,
                        y: Math.floor((((player.serverValue.value.Pos.value.value[2] as number) /* TEMP */ - 8) / 16) * currentScale) / currentScale,
                        size: 24 / currentScale,
                        opacity: player.newerDataAvailableForPlayer ? 0.6 : 1,
                        meta: player,
                    });
                    break;
                case "PlayerServer":
                    // IDEA: Maybe add a way to display the player's skin's head texture.
                    if (player.serverValue.value.Pos?.type !== "list") continue;
                    if (player.serverValue.value.Pos.value.type !== "float") continue;
                    if (player.serverValue.value.Pos.value.value.length < 3) continue;
                    playerImages.push({
                        img: MAP_ICONS.playerServerIconImage,
                        // The `- 8` fixes it not being positioned correctly on the map.
                        x: Math.floor(((player.serverValue.value.Pos.value.value[0] - 8) / 16) * currentScale) / currentScale,
                        y: Math.floor(((player.serverValue.value.Pos.value.value[2] - 8) / 16) * currentScale) / currentScale,
                        size: 24 / currentScale,
                        opacity: player.newerDataAvailableForPlayer ? 0.6 : 1,
                        meta: player,
                    });
                    break;
                default:
                    continue;
            }
        }
        if (playerImages.length === 0) return true;
        engineRef.current.drawImage(playerImages, MAP_LAYERS.playersOverlay);
        return true;
    }
    function renderIntegrationOverlayOnMap(integrationOverlay: IntegrationWorldEditor2DOverlay, currentScale: number, unrender = false): boolean {
        if (!engineRef.current) return false;
        if (!engineRef.current.images) return false;
        if (!engineRef.current.isReady) return false;
        const layer: number | undefined = WorldEditor2DLayerRegistry.registry.get(integrationOverlay.typeId);
        if (layer === undefined) throw new Error(`Unregistered integration overlay type: ${integrationOverlay.typeId}`);
        engineRef.current.clearLayer(layer);
        if (unrender) return true;
        if (!integrationOverlay.assetsLoaded) return false;
        const loadState: IntegrationWorldEditor2DOverlayLoadState = integrationOverlay.loadState.get();
        if (loadState === "no_data" || loadState === "N/A" || loadState === "error") return true; // REVIEW: Maybe error shouldn't return true.
        if (loadState !== "loaded") return false;
        const currentDimension: number = dimensionVectorDimensionToInt(props.dataStorageObject.worldEditor2D.dimension);
        const overlayImages: WorldEditor2DIntegrationMapImageItem[] = integrationOverlay.renderItems({ currentScale, dimension: currentDimension });
        if (overlayImages.length === 0) return true;
        engineRef.current.drawImage(overlayImages, layer);
        return true;
    }
    function renderIntegrationOverlaysOnMap(
        currentScale: number,
        renderState: Map<IntegrationWorldEditor2DOverlay, boolean> | boolean | null,
        render: ReadonlyMap<`integration_${string}:${string}`, boolean> | boolean
    ): Map<IntegrationWorldEditor2DOverlay, boolean> | boolean {
        if (!engineRef.current) return false;
        if (!engineRef.current.images) return false;
        if (!engineRef.current.isReady) return false;
        if (renderState === true && render === true) return true;
        if (renderState === false && render === false) return false;
        const result: Map<IntegrationWorldEditor2DOverlay, boolean> =
            typeof renderState === "object" && renderState ? renderState : new Map<IntegrationWorldEditor2DOverlay, boolean>();
        let unifiedResult: boolean | null | undefined;
        for (const integrationOverlay of integrationOverlays.values()) {
            const renderOverlay: boolean =
                typeof render === "boolean" ? render : (
                    (render.get(integrationOverlay.typeId) ?? false) /* REVIEW: Figure out if this should be true or false. */
                );
            if (typeof renderState === "object" && renderState?.get(integrationOverlay) === renderOverlay) {
                if (unifiedResult === undefined) unifiedResult = renderOverlay;
                else if (unifiedResult !== null && unifiedResult !== renderOverlay) unifiedResult = null;
                continue;
            }
            if (typeof renderState === "boolean" && renderState === renderOverlay) {
                if (unifiedResult === undefined) unifiedResult = renderOverlay;
                else if (unifiedResult !== null && unifiedResult !== renderOverlay) unifiedResult = null;
                continue;
            }
            const renderResult: boolean = renderIntegrationOverlayOnMap(integrationOverlay, currentScale, !renderOverlay);
            if (unifiedResult === undefined) unifiedResult = renderResult ? renderOverlay : !renderOverlay;
            else if (unifiedResult !== null && unifiedResult !== (renderResult ? renderOverlay : !renderOverlay)) unifiedResult = null;
            result.set(integrationOverlay, renderResult ? renderOverlay : !renderOverlay);
        }
        if (typeof unifiedResult === "boolean") return unifiedResult;
        return result;
    }
    interface BaseContextMenuInteraction {
        openContextMenu(anchorPoint: Vector2): void;
        setOpen(isOpen: boolean): void;
        get isOpen(): boolean;
        setAnchorPoint(anchorPoint: Vector2): void;
        get anchorPoint(): Vector2;
    }
    interface DimensionSwitchContextMenuInteraction extends BaseContextMenuInteraction {
        $?: never;
    }
    const dimensionSwitcherContextMenuInteractionRef: RefObject<DimensionSwitchContextMenuInteraction> = useRef<DimensionSwitchContextMenuInteraction>(null);
    function DimensionSwitcherContextMenu({ interactionRef }: { interactionRef: RefObject<DimensionSwitchContextMenuInteraction> }): JSX.Element {
        const [worldEditor2DDimensionSwitcherContextMenu_isOpen, worldEditor2DDimensionSwitcherContextMenu_setOpen] = useState(false);
        const [worldEditor2DDimensionSwitcherContextMenu_anchorPoint, worldEditor2DDimensionSwitcherContextMenu_setAnchorPoint] = useState({ x: 0, y: 0 });
        interactionRef.current = {
            openContextMenu(anchorPoint: Vector2): void {
                worldEditor2DDimensionSwitcherContextMenu_setAnchorPoint(anchorPoint);
                worldEditor2DDimensionSwitcherContextMenu_setOpen(true);
            },
            setOpen(isOpen: boolean): void {
                worldEditor2DDimensionSwitcherContextMenu_setOpen(isOpen);
            },
            get isOpen(): boolean {
                return worldEditor2DDimensionSwitcherContextMenu_isOpen;
            },
            setAnchorPoint(anchorPoint: Vector2): void {
                worldEditor2DDimensionSwitcherContextMenu_setAnchorPoint(anchorPoint);
            },
            get anchorPoint(): Vector2 {
                return worldEditor2DDimensionSwitcherContextMenu_anchorPoint;
            },
        };
        return (
            <ControlledMenu
                anchorPoint={worldEditor2DDimensionSwitcherContextMenu_anchorPoint}
                state={worldEditor2DDimensionSwitcherContextMenu_isOpen ? "open" : "closed"}
                direction="right"
                onClose={(): void => void worldEditor2DDimensionSwitcherContextMenu_setOpen(false)}
            >
                {(): JSX.Element => {
                    const dimensionOptions:
                        | { overworld: 0 }
                        | Record<Dimension | `${string}:${string}`, number>
                        | Record<Dimension | DimensionMCCE | `${string}:${string}`, number> =
                        !props.tab.db && typeof chunksDat === "object" ? { overworld: 0 }
                        : typeof dimensionNameIdTable !== "object" ?
                            {
                                ...(props.tab.cachedDBKeys?.MCChinaDevDimension?.length ?
                                    (Object.fromEntries(
                                        dimensionsMCCE
                                            .map((dimension: DimensionMCCE, i: number) => (!dimensions.includes(dimension as never) ? [dimension, i] : null))
                                            .filter((dimension): dimension is [DimensionMCCE, number] => dimension !== null)
                                    ) as Record<DimensionMCCE, number>)
                                :   undefined),
                                ...(Object.fromEntries(dimensions.map((dimension: Dimension, i: number) => [dimension, i])) as Record<Dimension, number>),
                            }
                        :   getDimensionTypesSync(dimensionNameIdTable, { includeMCCEDimensions: !!props.tab.cachedDBKeys?.MCChinaDevDimension?.length });
                    return (
                        <>
                            <MenuHeader>Dimension</MenuHeader>
                            {(Object.entries(dimensionOptions) as [Dimension | `${string}:${string}`, number][])
                                .sort((a: [Dimension | `${string}:${string}`, number], b: [Dimension | `${string}:${string}`, number]): number => a[1] - b[1])
                                .map(
                                    ([dimensionName, dimensionId]: [Dimension | `${string}:${string}`, number]): JSX.Element => (
                                        <MenuItem
                                            type="checkbox"
                                            checked={props.dataStorageObject.worldEditor2D.dimension === intToDimensionVectorDimension(dimensionId)}
                                            onClick={(): void => {
                                                props.dataStorageObject.worldEditor2D.dimension = intToDimensionVectorDimension(dimensionId);
                                                reloadMap(false, "renderFrame");
                                            }}
                                        >
                                            {`${dimensionName} (${formatter.format(dimensionId)})`}
                                        </MenuItem>
                                    )
                                )}
                            {!props.tab.db && typeof chunksDat === "object" ?
                                null
                            : dimensionNameIdTable === "error" ?
                                <MenuItem disabled>Failed to load dimension name ID table, any custom dimensions are not shown.</MenuItem>
                            : dimensionNameIdTable === "loading" ?
                                <MenuItem disabled>The dimension name ID table is still loading, any custom dimensions are not shown.</MenuItem>
                            : dimensionNameIdTable === undefined ?
                                <MenuItem disabled>The dimension name ID table has not started loading, any custom dimensions are not shown.</MenuItem>
                            :   null}
                        </>
                    );
                }}
            </ControlledMenu>
        );
    }
    interface LayerSwitchContextMenuInteraction extends BaseContextMenuInteraction {
        $?: never;
    }
    const layerContextMenuInteractionRef: RefObject<LayerSwitchContextMenuInteraction> = useRef<LayerSwitchContextMenuInteraction>(null);
    function LayerContextMenu({ interactionRef }: { interactionRef: RefObject<LayerSwitchContextMenuInteraction> }): JSX.Element {
        const [worldEditor2DLayerContextMenu_isOpen, worldEditor2DLayerContextMenu_setOpen] = useState(false);
        const [worldEditor2DLayerContextMenu_anchorPoint, worldEditor2DLayerContextMenu_setAnchorPoint] = useState({ x: 0, y: 0 });
        interactionRef.current = {
            openContextMenu(anchorPoint: Vector2): void {
                worldEditor2DLayerContextMenu_setAnchorPoint(anchorPoint);
                worldEditor2DLayerContextMenu_setOpen(true);
            },
            setOpen(isOpen: boolean): void {
                worldEditor2DLayerContextMenu_setOpen(isOpen);
            },
            get isOpen(): boolean {
                return worldEditor2DLayerContextMenu_isOpen;
            },
            setAnchorPoint(anchorPoint: Vector2): void {
                worldEditor2DLayerContextMenu_setAnchorPoint(anchorPoint);
            },
            get anchorPoint(): Vector2 {
                return worldEditor2DLayerContextMenu_anchorPoint;
            },
        };
        return (
            <ControlledMenu
                anchorPoint={worldEditor2DLayerContextMenu_anchorPoint}
                state={worldEditor2DLayerContextMenu_isOpen ? "open" : "closed"}
                direction="right"
                onClose={(): void => void worldEditor2DLayerContextMenu_setOpen(false)}
            >
                <MenuHeader>Layer</MenuHeader>
                <MenuItem
                    type="checkbox"
                    checked={props.dataStorageObject.worldEditor2D.layer === "surface"}
                    onClick={(): void => {
                        props.dataStorageObject.worldEditor2D.layer = "surface";
                        reloadMap(false, "renderFrame");
                    }}
                >
                    Surface
                </MenuItem>
                <MenuItem
                    type="checkbox"
                    checked={props.dataStorageObject.worldEditor2D.layer === "underground"}
                    onClick={(): void => {
                        props.dataStorageObject.worldEditor2D.layer = "underground";
                        reloadMap(false, "renderFrame");
                    }}
                    disabled={props.dataStorageObject.worldEditor2D.dimension !== "overworld"}
                    title={props.dataStorageObject.worldEditor2D.dimension !== "overworld" ? "Underground mode is only available in the Overworld." : ""}
                >
                    Underground (Cave Biomes)
                </MenuItem>
                <MenuItem
                    type="checkbox"
                    checked={props.dataStorageObject.worldEditor2D.layer === "bottom"}
                    onClick={(): void => {
                        props.dataStorageObject.worldEditor2D.layer = "bottom";
                        reloadMap(false, "renderFrame");
                    }}
                    disabled={props.dataStorageObject.worldEditor2D.dimension !== "overworld"}
                    title={props.dataStorageObject.worldEditor2D.dimension !== "overworld" ? "Bottom mode is only available in the Overworld." : ""}
                >
                    Bottom (y=-51)
                </MenuItem>
                <MenuItem
                    type="checkbox"
                    checked={typeof props.dataStorageObject.worldEditor2D.layer === "number"}
                    onClick={async (): Promise<void> => {
                        const lastValue: number =
                            typeof props.dataStorageObject.worldEditor2D.layer === "number" ? props.dataStorageObject.worldEditor2D.layer : 0;
                        const layer: ShowNumberInputDialogResult = await showNumberInputDialog({
                            optionLabel: "Custom layer: ",
                            optionDefaultValue: lastValue,
                            submitButtonText: "Set layer",
                            optionMinValue: -513,
                            optionMaxValue: 512,
                            optionStep: 1,
                        });
                        if (layer.canceled) return;
                        if (lastValue !== (typeof props.dataStorageObject.worldEditor2D.layer === "number" ? props.dataStorageObject.worldEditor2D.layer : 0)) {
                            return;
                        }
                        props.dataStorageObject.worldEditor2D.layer = Math.trunc(layer.value);
                        reloadMap(false, "renderFrame");
                    }}
                >
                    Custom
                    {typeof props.dataStorageObject.worldEditor2D.layer === "number" ?
                        ` (${formatter.format(props.dataStorageObject.worldEditor2D.layer)})`
                    :   ""}
                </MenuItem>
            </ControlledMenu>
        );
    }
    interface SettingsContextMenuInteraction extends BaseContextMenuInteraction {
        $?: never;
    }
    const settingsContextMenuInteractionRef: RefObject<SettingsContextMenuInteraction> = useRef<SettingsContextMenuInteraction>(null);
    function SettingsContextMenu({ interactionRef }: { interactionRef: RefObject<SettingsContextMenuInteraction> }): JSX.Element {
        const [worldEditor2DSettingsContextMenu_isOpen, worldEditor2DSettingsContextMenu_setOpen] = useState(false);
        const [worldEditor2DSettingsContextMenu_anchorPoint, worldEditor2DSettingsContextMenu_setAnchorPoint] = useState({ x: 0, y: 0 });
        interactionRef.current = {
            openContextMenu(anchorPoint: Vector2): void {
                worldEditor2DSettingsContextMenu_setAnchorPoint(anchorPoint);
                worldEditor2DSettingsContextMenu_setOpen(true);
            },
            setOpen(isOpen: boolean): void {
                worldEditor2DSettingsContextMenu_setOpen(isOpen);
            },
            get isOpen(): boolean {
                return worldEditor2DSettingsContextMenu_isOpen;
            },
            setAnchorPoint(anchorPoint: Vector2): void {
                worldEditor2DSettingsContextMenu_setAnchorPoint(anchorPoint);
            },
            get anchorPoint(): Vector2 {
                return worldEditor2DSettingsContextMenu_anchorPoint;
            },
        };
        return (
            <ControlledMenu
                anchorPoint={worldEditor2DSettingsContextMenu_anchorPoint}
                state={worldEditor2DSettingsContextMenu_isOpen ? "open" : "closed"}
                direction="right"
                onClose={(): void => void worldEditor2DSettingsContextMenu_setOpen(false)}
            >
                <MenuHeader>Settings</MenuHeader>
                <SubMenu label="Render Type">
                    {/* TODO: Add hover descriptions to the options via the titles. */}
                    <MenuItem
                        type="checkbox"
                        checked={props.dataStorageObject.worldEditor2D.renderType === "biomes"}
                        onClick={(): void => {
                            props.dataStorageObject.worldEditor2D.renderType = "biomes";
                            engineRef.current?.render();
                        }}
                    >
                        Biomes
                    </MenuItem>
                    <MenuItem
                        type="checkbox"
                        checked={props.dataStorageObject.worldEditor2D.renderType === "blocks_accurate"}
                        onClick={(): void => {
                            props.dataStorageObject.worldEditor2D.renderType = "blocks_accurate";
                            engineRef.current?.render();
                        }}
                        disabled
                        title="Not implemented yet."
                    >
                        Blocks - Accurate
                    </MenuItem>
                    <MenuItem
                        type="checkbox"
                        checked={props.dataStorageObject.worldEditor2D.renderType === "blocks_map"}
                        onClick={(): void => {
                            props.dataStorageObject.worldEditor2D.renderType = "blocks_map";
                            engineRef.current?.render();
                        }}
                        disabled
                        title="Not implemented yet."
                    >
                        Blocks - Map
                    </MenuItem>
                    <MenuItem
                        type="checkbox"
                        checked={props.dataStorageObject.worldEditor2D.renderType === "heightmap"}
                        onClick={(): void => {
                            props.dataStorageObject.worldEditor2D.renderType = "heightmap";
                            engineRef.current?.render();
                        }}
                    >
                        Heightmap
                    </MenuItem>
                </SubMenu>
                <MenuDivider />
                <MenuItem
                    type="checkbox"
                    checked={props.dataStorageObject.worldEditor2D.heightmap || props.dataStorageObject.worldEditor2D.renderType === "heightmap"}
                    onClick={(): void => {
                        props.dataStorageObject.worldEditor2D.heightmap = !props.dataStorageObject.worldEditor2D.heightmap;
                        engineRef.current?.render();
                    }}
                    disabled={props.dataStorageObject.worldEditor2D.renderType === "heightmap"}
                    title={
                        props.dataStorageObject.worldEditor2D.renderType === "heightmap" ?
                            "The Show Heightmap option cannot be disabled while the render type is set to Heightmap."
                        :   ""
                    }
                >
                    Show Heightmap
                </MenuItem>
                <SubMenu label="Show Grid Lines">
                    <MenuItem
                        type="checkbox"
                        title="Always shows grid lines, regardless of zoom level."
                        checked={props.dataStorageObject.worldEditor2D.showGrid === true}
                        onClick={(): void => {
                            props.dataStorageObject.worldEditor2D.showGrid = true;
                            engineRef.current?.render();
                            if (!engineRef.current) return;
                            engineRef.current.clearLayer(1);
                            engineRef.current.drawGridLines(1, 1, "#1e293b", 1);
                        }}
                    >
                        Always
                    </MenuItem>
                    <MenuItem
                        type="checkbox"
                        title="Only shows grid lines when the zoom level is at or above a chosen threshold."
                        checked={typeof props.dataStorageObject.worldEditor2D.showGrid === "number"}
                        onClick={async (): Promise<void> => {
                            const lastValue: number =
                                typeof props.dataStorageObject.worldEditor2D.showGrid === "number" ? props.dataStorageObject.worldEditor2D.showGrid : 8;
                            const threshold: ShowNumberInputDialogResult = await showNumberInputDialog({
                                optionLabel: "Custom zoom threshold: ",
                                optionDefaultValue: lastValue,
                                submitButtonText: "Set threshold",
                                optionMinValue: 0,
                                optionStep: 1,
                            });
                            if (threshold.canceled) return;
                            if (
                                lastValue !==
                                (typeof props.dataStorageObject.worldEditor2D.showGrid === "number" ? props.dataStorageObject.worldEditor2D.showGrid : 8)
                            ) {
                                return;
                            }
                            props.dataStorageObject.worldEditor2D.showGrid = Math.trunc(threshold.value);
                            if (!engineRef.current) return;
                            engineRef.current.clearLayer(1);
                            if (props.dataStorageObject.worldEditor2D.zoom >= props.dataStorageObject.worldEditor2D.showGrid) {
                                engineRef.current.drawGridLines(1, 1, "#1e293b", 1);
                            }
                        }}
                    >
                        With Threshold
                        {typeof props.dataStorageObject.worldEditor2D.showGrid === "number" ? ` (${props.dataStorageObject.worldEditor2D.showGrid})` : ""}
                    </MenuItem>
                    <MenuItem
                        type="checkbox"
                        title="Never shows grid lines, regardless of zoom level."
                        checked={props.dataStorageObject.worldEditor2D.showGrid === false}
                        onClick={(): void => {
                            props.dataStorageObject.worldEditor2D.showGrid = false;
                            if (!engineRef.current) return;
                            engineRef.current.clearLayer(1);
                        }}
                    >
                        Never
                    </MenuItem>
                </SubMenu>
                <MenuDivider />
                <SubMenu label="Set defaults...">
                    <MenuItem
                        type="checkbox"
                        checked={config.views.world.modeSettings["2D"].showHeightmapDefault}
                        onClick={(): void => {
                            config.views.world.modeSettings["2D"].showHeightmapDefault = !config.views.world.modeSettings["2D"].showHeightmapDefault;
                        }}
                    >
                        Show Heightmap
                    </MenuItem>
                    <SubMenu label="Show Grid Lines">
                        <MenuItem
                            type="checkbox"
                            title="Always shows grid lines, regardless of zoom level."
                            checked={config.views.world.modeSettings["2D"].showGridDefault === true}
                            onClick={(): void => {
                                config.views.world.modeSettings["2D"].showGridDefault = true;
                            }}
                        >
                            Always
                        </MenuItem>
                        <MenuItem
                            type="checkbox"
                            title="Only shows grid lines when the zoom level is at or above a chosen threshold."
                            checked={typeof config.views.world.modeSettings["2D"].showGridDefault === "number"}
                            onClick={async (): Promise<void> => {
                                const lastValue: number =
                                    typeof config.views.world.modeSettings["2D"].showGridDefault === "number" ?
                                        config.views.world.modeSettings["2D"].showGridDefault
                                    :   8;
                                const threshold: ShowNumberInputDialogResult = await showNumberInputDialog({
                                    optionLabel: "Custom zoom threshold: ",
                                    optionDefaultValue: lastValue,
                                    submitButtonText: "Set threshold",
                                    optionMinValue: 0,
                                    optionStep: 1,
                                });
                                if (threshold.canceled) return;
                                if (
                                    lastValue !==
                                    (typeof config.views.world.modeSettings["2D"].showGridDefault === "number" ?
                                        config.views.world.modeSettings["2D"].showGridDefault
                                    :   8)
                                ) {
                                    return;
                                }
                                config.views.world.modeSettings["2D"].showGridDefault = Math.trunc(threshold.value);
                            }}
                        >
                            With Threshold
                            {typeof config.views.world.modeSettings["2D"].showGridDefault === "number" ?
                                ` (${config.views.world.modeSettings["2D"].showGridDefault})`
                            :   ""}
                        </MenuItem>
                        <MenuItem
                            type="checkbox"
                            title="Never shows grid lines, regardless of zoom level."
                            checked={config.views.world.modeSettings["2D"].showGridDefault === false}
                            onClick={(): void => {
                                config.views.world.modeSettings["2D"].showGridDefault = false;
                            }}
                        >
                            Never
                        </MenuItem>
                    </SubMenu>
                    {/* TODO (Important): Add the render type option to here too once the config option for it is added. */}
                </SubMenu>
            </ControlledMenu>
        );
    }
    interface VisibleOverlaysContextMenuInteraction extends BaseContextMenuInteraction {
        $?: never;
    }
    const visibleOverlaysContextMenuInteractionRef: RefObject<VisibleOverlaysContextMenuInteraction> = useRef<VisibleOverlaysContextMenuInteraction>(null);
    function VisibleOverlaysContextMenu({ interactionRef }: { interactionRef: RefObject<VisibleOverlaysContextMenuInteraction> }): JSX.Element {
        const [worldEditor2DVisibleOverlaysContextMenu_isOpen, worldEditor2DVisibleOverlaysContextMenu_setOpen] = useState(false);
        const [worldEditor2DVisibleOverlaysContextMenu_anchorPoint, worldEditor2DVisibleOverlaysContextMenu_setAnchorPoint] = useState({ x: 0, y: 0 });
        interactionRef.current = {
            openContextMenu(anchorPoint: Vector2): void {
                worldEditor2DVisibleOverlaysContextMenu_setAnchorPoint(anchorPoint);
                worldEditor2DVisibleOverlaysContextMenu_setOpen(true);
            },
            setOpen(isOpen: boolean): void {
                worldEditor2DVisibleOverlaysContextMenu_setOpen(isOpen);
            },
            get isOpen(): boolean {
                return worldEditor2DVisibleOverlaysContextMenu_isOpen;
            },
            setAnchorPoint(anchorPoint: Vector2): void {
                worldEditor2DVisibleOverlaysContextMenu_setAnchorPoint(anchorPoint);
            },
            get anchorPoint(): Vector2 {
                return worldEditor2DVisibleOverlaysContextMenu_anchorPoint;
            },
        };
        return (
            <ControlledMenu
                anchorPoint={worldEditor2DVisibleOverlaysContextMenu_anchorPoint}
                state={worldEditor2DVisibleOverlaysContextMenu_isOpen ? "open" : "closed"}
                direction="right"
                onClose={(): void => void worldEditor2DVisibleOverlaysContextMenu_setOpen(false)}
            >
                <MenuHeader>Overlays</MenuHeader>
                <MenuItem
                    type="checkbox"
                    checked={props.dataStorageObject.worldEditor2D.dataOverlays.players}
                    onClick={(): void => {
                        props.dataStorageObject.worldEditor2D.dataOverlays.players = !props.dataStorageObject.worldEditor2D.dataOverlays.players;
                        engineRef.current?.render();
                    }}
                >
                    Players
                </MenuItem>
                <MenuItem
                    type="checkbox"
                    checked={props.dataStorageObject.worldEditor2D.dataOverlays.entities}
                    onClick={(): void => {
                        props.dataStorageObject.worldEditor2D.dataOverlays.entities = !props.dataStorageObject.worldEditor2D.dataOverlays.entities;
                        engineRef.current?.render();
                    }}
                    hidden
                >
                    Entities
                </MenuItem>
                <MenuItem
                    type="checkbox"
                    checked={props.dataStorageObject.worldEditor2D.dataOverlays.portals}
                    onClick={(): void => {
                        props.dataStorageObject.worldEditor2D.dataOverlays.portals = !props.dataStorageObject.worldEditor2D.dataOverlays.portals;
                        engineRef.current?.render();
                    }}
                >
                    Portals
                </MenuItem>
                <MenuItem
                    type="checkbox"
                    checked={props.dataStorageObject.worldEditor2D.dataOverlays.structureSpawningBoundingBoxes}
                    onClick={(): void => {
                        props.dataStorageObject.worldEditor2D.dataOverlays.structureSpawningBoundingBoxes =
                            !props.dataStorageObject.worldEditor2D.dataOverlays.structureSpawningBoundingBoxes;
                        engineRef.current?.render();
                    }}
                    hidden
                >
                    Structure Spawning Bounding Boxes
                </MenuItem>
                <SubMenu label="Integrations...">
                    {integrationsWithOverlays.map((integration: IntegrationWithOverlays): JSX.Element => {
                        // IDEA: Make this automatically refresh when the state updates if the detectionStatus is `"loading"`, `"not_loading"`, or `undefined`.
                        const detectionStatus = detectedIntegrationsWithOverlays.get(integration.id);
                        switch (detectionStatus) {
                            case integration:
                                return (
                                    <SubMenu label={integration.name}>
                                        {integration.worldEditor2D.overlays.map(
                                            (overlayConstructor: IntegrationWorldEditor2DOverlayConstructor): JSX.Element => {
                                                const overlay: IntegrationWorldEditor2DOverlay | undefined = integrationOverlays.get(overlayConstructor);
                                                if (!overlay) {
                                                    return (
                                                        <SubMenu
                                                            label={
                                                                <>
                                                                    <div
                                                                        class="nsel ndrg"
                                                                        style="display: inline-block; vertical-align: middle; width: 16px; height: 17px; position: absolute; left: 5px; top: 6px; text-align: center;"
                                                                    >
                                                                        <span style={{ color: "yellow" }}>?</span>
                                                                    </div>
                                                                    {overlayConstructor.typeId} (<span style={{ color: "red" }}>MISSING</span>)
                                                                </>
                                                            }
                                                            itemProps={{
                                                                title: "This integration overlay is not in the integrationOverlays map, this is a bug, please report this as a bug.",
                                                            }}
                                                        >
                                                            <MenuItem
                                                                onClick={(): void => {
                                                                    clipboard.writeText("2D_WORLD_MAP_INTEGRATION_OVERLAY_MISSING_FROM_MAP");
                                                                }}
                                                            >
                                                                <span style={{ color: "red" }}>2D_WORLD_MAP_INTEGRATION_OVERLAY_MISSING_FROM_MAP</span>&nbsp;
                                                                <span style={{ color: "gray" }}>(Click to copy error)</span>
                                                            </MenuItem>
                                                        </SubMenu>
                                                    );
                                                }
                                                const isEnabled: boolean =
                                                    typeof props.dataStorageObject.worldEditor2D.dataOverlays.integrationOverlays === "boolean" ?
                                                        props.dataStorageObject.worldEditor2D.dataOverlays.integrationOverlays
                                                    :   (props.dataStorageObject.worldEditor2D.dataOverlays.integrationOverlays.get(overlay.typeId) ?? false);
                                                const loadState: IntegrationWorldEditor2DOverlayLoadState = overlay.loadState.get();
                                                const onOverlayCheckboxClick: () => void = (): void => {
                                                    if (props.dataStorageObject.worldEditor2D.dataOverlays.integrationOverlays === true) {
                                                        if (integrationOverlays.size === 1) {
                                                            props.dataStorageObject.worldEditor2D.dataOverlays.integrationOverlays = false;
                                                            // overlay.unloadData();
                                                            engineRef.current?.render();
                                                            return;
                                                        }
                                                        const enabledMap = new Map<`integration_${string}:${string}`, boolean>();
                                                        for (const value of integrationOverlays.values()) {
                                                            enabledMap.set(value.typeId, value !== overlay);
                                                        }
                                                        props.dataStorageObject.worldEditor2D.dataOverlays.integrationOverlays = enabledMap;
                                                        // overlay.unloadData();
                                                        engineRef.current?.render();
                                                        return;
                                                    }
                                                    if (props.dataStorageObject.worldEditor2D.dataOverlays.integrationOverlays === false) {
                                                        if (integrationOverlays.size === 1) {
                                                            props.dataStorageObject.worldEditor2D.dataOverlays.integrationOverlays = true;
                                                            // void overlay.loadData();
                                                            engineRef.current?.render();
                                                            return;
                                                        }
                                                        const enabledMap = new Map<`integration_${string}:${string}`, boolean>();
                                                        for (const value of integrationOverlays.values()) {
                                                            enabledMap.set(value.typeId, value === overlay);
                                                        }
                                                        props.dataStorageObject.worldEditor2D.dataOverlays.integrationOverlays = enabledMap;
                                                        // void overlay.loadData();
                                                        engineRef.current?.render();
                                                        return;
                                                    }
                                                    if (integrationOverlays.size === 1) {
                                                        props.dataStorageObject.worldEditor2D.dataOverlays.integrationOverlays =
                                                            !props.dataStorageObject.worldEditor2D.dataOverlays.integrationOverlays.get(overlay.typeId);
                                                        // if (props.dataStorageObject.worldEditor2D.dataOverlays.integrationOverlays) void overlay.loadData();
                                                        // else overlay.unloadData();
                                                        engineRef.current?.render();
                                                        return;
                                                    }
                                                    const newEnabledState: boolean =
                                                        !props.dataStorageObject.worldEditor2D.dataOverlays.integrationOverlays.get(overlay.typeId);
                                                    props.dataStorageObject.worldEditor2D.dataOverlays.integrationOverlays.set(overlay.typeId, newEnabledState);
                                                    switchFromMapToBooleanCheck: {
                                                        for (const value of props.dataStorageObject.worldEditor2D.dataOverlays.integrationOverlays.values()) {
                                                            if (value !== newEnabledState) break switchFromMapToBooleanCheck;
                                                        }
                                                        props.dataStorageObject.worldEditor2D.dataOverlays.integrationOverlays = newEnabledState;
                                                    }
                                                    // if (newEnabledState) void overlay.loadData();
                                                    // else overlay.unloadData();
                                                    engineRef.current?.render();
                                                };
                                                switch (isEnabled && loadState) {
                                                    case "loaded":
                                                    case false:
                                                        return (
                                                            <MenuItem type="checkbox" checked={isEnabled} onClick={onOverlayCheckboxClick}>
                                                                {overlay.label}
                                                            </MenuItem>
                                                        );
                                                    case "loading":
                                                        return (
                                                            <MenuItem
                                                                type="checkbox"
                                                                title="This overlay is currently loading. You will need to close and reopen the overlays menu in order to refresh this."
                                                                checked={isEnabled}
                                                                onClick={onOverlayCheckboxClick}
                                                            >
                                                                <div style="display: inline-block; vertical-align: middle; width: 16px; height: 16px; position: relative; top: -1px;">
                                                                    <img
                                                                        src="resource://images/ui/misc/loading_spinner.gif"
                                                                        class="nsel ndrg piximg"
                                                                        style={{ display: "inline-block", width: "14px", height: "14px", margin: "1px" }}
                                                                        aria-hidden="true"
                                                                    />
                                                                </div>
                                                                &nbsp;
                                                                {overlay.label}
                                                            </MenuItem>
                                                        );
                                                    case "error":
                                                        return (
                                                            <MenuItem
                                                                type="checkbox"
                                                                title="An error occurred while trying to load this overlay."
                                                                checked={isEnabled}
                                                                onClick={onOverlayCheckboxClick}
                                                            >
                                                                <div style="display: inline-block; vertical-align: middle; width: 16px; height: 17px; position: relative; top: 1px; text-align: center;">
                                                                    <span style={{ color: "red" }}>!</span>
                                                                </div>
                                                                &nbsp;
                                                                {overlay.label}
                                                            </MenuItem>
                                                        );
                                                    case "no_data":
                                                        return (
                                                            <MenuItem
                                                                type="checkbox"
                                                                title="This overlay has no data."
                                                                checked={isEnabled}
                                                                onClick={onOverlayCheckboxClick}
                                                            >
                                                                {overlay.label}&nbsp;<span style={{ color: "gray" }}>(No data)</span>
                                                            </MenuItem>
                                                        );
                                                    case "not_loading":
                                                        return (
                                                            <MenuItem
                                                                type="checkbox"
                                                                title="This overlay has not been requested to start loading yet, if this state persists for a while, please report this as a bug. You will need to close and reopen the overlays menu in order to refresh this."
                                                                checked={isEnabled}
                                                                onClick={onOverlayCheckboxClick}
                                                            >
                                                                <div style="display: inline-block; vertical-align: middle; width: 16px; height: 16px; position: relative; top: -1px;">
                                                                    <img
                                                                        // IDEA: Make this a GIF.
                                                                        src="resource://images/ui/glyphs/hourglass.png"
                                                                        class="nsel ndrg piximg"
                                                                        style={{ display: "inline-block", width: "8px", height: "12px", margin: "2px 4px" }}
                                                                        aria-hidden="true"
                                                                    />
                                                                </div>
                                                                &nbsp;
                                                                {overlay.label}
                                                            </MenuItem>
                                                        );
                                                    case "N/A":
                                                        return (
                                                            <MenuItem
                                                                type="checkbox"
                                                                title="This overlay is not available for this tab."
                                                                checked={isEnabled}
                                                                onClick={onOverlayCheckboxClick}
                                                                disabled
                                                            >
                                                                {/* IDEA: Make the N/A a separate color. */}
                                                                {overlay.label} (N/A)
                                                            </MenuItem>
                                                        );
                                                    default:
                                                        return (
                                                            <SubMenu
                                                                label={
                                                                    <>
                                                                        <div
                                                                            class="nsel ndrg"
                                                                            style="display: inline-block; vertical-align: middle; width: 16px; height: 17px; position: absolute; left: 5px; top: 6px; text-align: center;"
                                                                        >
                                                                            <span style={{ color: "orange" }}>!?</span>
                                                                        </div>
                                                                        {overlay.label} (<span style={{ color: "red" }}>BUG DETECTED</span>)
                                                                    </>
                                                                }
                                                                itemProps={{
                                                                    title: "This overlay's load state is not a recognized value, this is a bug, please report this as a bug.",
                                                                }}
                                                            >
                                                                <MenuItem
                                                                    onClick={(): void => {
                                                                        clipboard.writeText(
                                                                            `UNRECOGNIZED_2D_WORLD_MAP_INTEGRATION_OVERLAY_LOAD_STATE: ${loadState}`
                                                                        );
                                                                    }}
                                                                >
                                                                    <span style={{ color: "red" }}>
                                                                        UNRECOGNIZED_2D_WORLD_MAP_INTEGRATION_OVERLAY_LOAD_STATE:{` ${loadState}`}
                                                                    </span>
                                                                    &nbsp;
                                                                    <span style={{ color: "gray" }}>(Click to copy error)</span>
                                                                </MenuItem>
                                                            </SubMenu>
                                                        );
                                                }
                                            }
                                        )}
                                    </SubMenu>
                                );
                            case "loading":
                                return (
                                    <SubMenu
                                        label={
                                            <>
                                                <div style="display: inline-block; vertical-align: middle; width: 16px; height: 16px; position: absolute; left: 5px; top: 5px;">
                                                    <img
                                                        src="resource://images/ui/misc/loading_spinner.gif"
                                                        class="nsel ndrg piximg"
                                                        style={{ display: "inline-block", width: "14px", height: "14px", margin: "1px" }}
                                                        aria-hidden="true"
                                                    />
                                                </div>
                                                {integration.name}
                                            </>
                                        }
                                        itemProps={{
                                            title: "This integration is currently being detected. You will need to close and reopen the overlays menu in order to refresh this.",
                                        }}
                                        disabled
                                    />
                                );
                            case "no_data":
                                return (
                                    <SubMenu label={<>{integration.name}</>} itemProps={{ title: "This integration was not detected on this tab." }} disabled />
                                );
                            case "error":
                                return (
                                    <SubMenu
                                        label={
                                            <>
                                                <div
                                                    class="nsel ndrg"
                                                    style="display: inline-block; vertical-align: middle; width: 16px; height: 17px; position: absolute; left: 5px; top: 6px; text-align: center;"
                                                >
                                                    <span style={{ color: "red" }}>!</span>
                                                </div>
                                                {integration.name}
                                            </>
                                        }
                                        itemProps={{ title: "An error occurred while trying to detect this integration." }}
                                        disabled
                                    />
                                );
                            case "not_loading":
                                return (
                                    <SubMenu
                                        // IDEA: Add something to detect if this has been waiting for too long.
                                        label={
                                            <>
                                                <div style="display: inline-block; vertical-align: middle; width: 16px; height: 16px; position: absolute; left: 5px; top: 5px;">
                                                    <img
                                                        // IDEA: Make this a GIF.
                                                        src="resource://images/ui/glyphs/hourglass.png"
                                                        class="nsel ndrg piximg"
                                                        style={{ display: "inline-block", width: "8px", height: "12px", margin: "2px 4px" }}
                                                        aria-hidden="true"
                                                    />
                                                </div>
                                                {integration.name}
                                            </>
                                        }
                                        itemProps={{
                                            title: "This integration has not been requested to start being detected yet, if this state persists for a while, please report this as a bug. You will need to close and reopen the overlays menu in order to refresh this.",
                                        }}
                                        disabled
                                    />
                                );
                            case undefined:
                                return (
                                    <SubMenu
                                        label={
                                            <>
                                                <div
                                                    class="nsel ndrg"
                                                    style="display: inline-block; vertical-align: middle; width: 16px; height: 17px; position: absolute; left: 5px; top: 6px; text-align: center;"
                                                >
                                                    <span style={{ color: "yellow" }}>?</span>
                                                </div>
                                                {integration.name} (<span style={{ color: "red" }}>BUG DETECTED</span>)
                                            </>
                                        }
                                        itemProps={{ title: "This integration's detection state is undefined, this is a bug, please report this as a bug." }}
                                    >
                                        <MenuItem
                                            onClick={(): void => {
                                                clipboard.writeText("UNDEFINED_2D_WORLD_MAP_INTEGRATION_DETECTION_STATE");
                                            }}
                                        >
                                            <span style={{ color: "red" }}>UNDEFINED_2D_WORLD_MAP_INTEGRATION_DETECTION_STATE</span>&nbsp;
                                            <span style={{ color: "gray" }}>(Click to copy error)</span>
                                        </MenuItem>
                                    </SubMenu>
                                );
                            default:
                                return (
                                    <SubMenu
                                        label={
                                            <>
                                                <div
                                                    class="nsel ndrg"
                                                    style="display: inline-block; vertical-align: middle; width: 16px; height: 17px; position: absolute; left: 5px; top: 6px; text-align: center;"
                                                >
                                                    <span style={{ color: "orange" }}>!?</span>
                                                </div>
                                                {integration.name} (<span style={{ color: "red" }}>BUG DETECTED</span>)
                                            </>
                                        }
                                        itemProps={{
                                            title: "This integration's detection state is not a recognized value, this is a bug, please report this as a bug.",
                                        }}
                                    >
                                        <MenuItem
                                            onClick={(): void => {
                                                clipboard.writeText(
                                                    `UNRECOGNIZED_2D_WORLD_MAP_INTEGRATION_DETECTION_STATE: ${detectionStatus as unknown as string}`
                                                );
                                            }}
                                        >
                                            <span style={{ color: "red" }}>
                                                UNRECOGNIZED_2D_WORLD_MAP_INTEGRATION_DETECTION_STATE:{` ${detectionStatus as unknown as string}`}
                                            </span>
                                            &nbsp;
                                            <span style={{ color: "gray" }}>(Click to copy error)</span>
                                        </MenuItem>
                                    </SubMenu>
                                );
                        }
                    })}
                </SubMenu>
                {/* TODO: Add a set defaults submenu here. */}
            </ControlledMenu>
        );
    }
    interface ChunkContextMenu_TargetChunkDetails {
        readonly dimension: Dimension | number;
        readonly chunk: VectorXZ;
        readonly rawPosition: Vector2;
        readonly block: VectorXZ;
    }
    interface ChunkContextMenuInteraction extends BaseContextMenuInteraction {
        targetChunkDetails: ChunkContextMenu_TargetChunkDetails | undefined;
    }
    const chunkContextMenuInteractionRef: RefObject<ChunkContextMenuInteraction> = useRef<ChunkContextMenuInteraction>(null);
    function ChunkContextMenu({ interactionRef }: { interactionRef: RefObject<ChunkContextMenuInteraction> }): JSX.Element {
        const [worldEditor2DChunkContextMenu_isOpen, worldEditor2DChunkContextMenu_setOpen] = useState(false);
        const [worldEditor2DChunkContextMenu_anchorPoint, worldEditor2DChunkContextMenu_setAnchorPoint] = useState({ x: 0, y: 0 });
        const [targetChunkDetails, setTargetChunkDetails] = useState<ChunkContextMenu_TargetChunkDetails | undefined>(undefined);

        interactionRef.current = {
            openContextMenu(anchorPoint: Vector2): void {
                worldEditor2DChunkContextMenu_setAnchorPoint(anchorPoint);
                worldEditor2DChunkContextMenu_setOpen(true);
            },
            setOpen(isOpen: boolean): void {
                worldEditor2DChunkContextMenu_setOpen(isOpen);
            },
            get isOpen(): boolean {
                return worldEditor2DChunkContextMenu_isOpen;
            },
            setAnchorPoint(anchorPoint: Vector2): void {
                worldEditor2DChunkContextMenu_setAnchorPoint(anchorPoint);
            },
            get anchorPoint(): Vector2 {
                return worldEditor2DChunkContextMenu_anchorPoint;
            },
            get targetChunkDetails(): ChunkContextMenu_TargetChunkDetails | undefined {
                return targetChunkDetails;
            },
            set targetChunkDetails(value: ChunkContextMenu_TargetChunkDetails | undefined) {
                setTargetChunkDetails(value);
            },
        };

        if (!targetChunkDetails) {
            return (
                <ControlledMenu
                    anchorPoint={worldEditor2DChunkContextMenu_anchorPoint}
                    state={worldEditor2DChunkContextMenu_isOpen ? "open" : "closed"}
                    direction="right"
                    onClose={(): void => void worldEditor2DChunkContextMenu_setOpen(false)}
                >
                    <MenuItem disabled>No Chunk Selected</MenuItem>
                </ControlledMenu>
            );
        }

        const chunkColorData = cachedChunkColorData.get(targetChunkDetails.chunk.x)?.get(targetChunkDetails.chunk.z);

        const height: number | undefined =
            typeof chunkColorData === "object" ? chunkColorData.heightMap?.[offsetTo2DChunkBlockColorDataIndex(targetChunkDetails.block) / 4] : undefined;
        const minHeight: number | undefined = typeof chunkColorData === "object" ? chunkColorData.heightRange?.[0] : undefined;
        const noCachedDBKeys: boolean = props.tab.cachedDBKeys === undefined;
        const existingKeys: ([rawKey: Buffer, contentType: MCDBChunkLinkedContentType] | [rawKeys: Buffer[], contentType: MCDBChunkLinkedContentType])[] = [];
        if (props.tab.cachedDBKeys) {
            for (const contentType of MCDBChunkLinkedContentTypes) {
                switch (contentType) {
                    case "AABBVolumes":
                    case "ActorDigestVersion":
                    case "BiomeState":
                    case "BlendingBiomeHeight":
                    case "BlendingData":
                    case "BlockEntity":
                    case "BorderBlocks":
                    case "Checksums":
                    case "ConversionData":
                    case "Data2D":
                    case "Data2DLegacy":
                    case "Data3D":
                    case "Digest":
                    case "Entity":
                    case "FinalizedState":
                    case "GeneratedPreCavesAndCliffsBlending":
                    case "GenerationSeed":
                    case "HardcodedSpawners":
                    case "LegacyBlockExtraData":
                    case "LegacyTerrain":
                    case "LegacyVersion":
                    case "MetaDataHash":
                    case "PendingTicks":
                    case "RandomTicks":
                    case "Version":
                    case "unknown0x70":
                    case "unknown0x71": {
                        const key: Buffer<ArrayBuffer> = generateChunkKeyFromIndices(
                            { ...targetChunkDetails.chunk, dimension: targetChunkDetails.dimension },
                            contentType
                        );
                        if (props.tab.cachedDBKeys[contentType].some((existingKey: Buffer): boolean => existingKey.equals(key))) {
                            existingKeys.push([key, contentType]);
                        }
                        break;
                    }
                    case "SubChunkPrefix": {
                        const key: Buffer<ArrayBuffer> = generateChunkKeyFromIndices(
                            { ...targetChunkDetails.chunk, dimension: targetChunkDetails.dimension },
                            contentType
                        );
                        const keys: Buffer[] = props.tab.cachedDBKeys[contentType].filter((existingKey: Buffer): boolean =>
                            existingKey.subarray(0, key.length).equals(key)
                        );
                        const keySubChunkIndices: number[] = keys.map((key: Buffer): number => {
                            try {
                                const indices = getChunkKeyIndices(key);
                                if ("subChunkIndex" in indices) return indices.subChunkIndex;
                            } catch {}
                            return NaN;
                        });
                        if (keys.length) {
                            existingKeys.push([
                                keys
                                    .map((key: Buffer, index: number): [key: Buffer, subChunkIndex: number] => [key, keySubChunkIndices[index]!])
                                    .sort((a: [key: Buffer, subChunkIndex: number], b: [key: Buffer, subChunkIndex: number]): number => a[1] - b[1])
                                    .map(([key, _subChunkIndex]: [key: Buffer, subChunkIndex: number]): Buffer => key),
                                contentType,
                            ]);
                        }
                        break;
                    }
                    case "JigsawStructureBlueprint": {
                        const key: Buffer<ArrayBuffer> = generateChunkKeyFromIndices(
                            { ...targetChunkDetails.chunk, dimension: targetChunkDetails.dimension },
                            contentType
                        ).subarray(0, 13);
                        const keys: Buffer[] = props.tab.cachedDBKeys[contentType].filter((existingKey: Buffer): boolean =>
                            existingKey.subarray(0, key.length).equals(key)
                        );
                        if (keys.length) existingKeys.push([keys, contentType]);
                        break;
                    }
                    // REVIEW: Make sure this works properly.
                    case "VersionEnchant":
                    case "VersionMarkInsert": {
                        const key: Buffer<ArrayBuffer> = generateChunkKeyFromIndices(
                            { ...targetChunkDetails.chunk, dimension: targetChunkDetails.dimension, dimensionVersion: 999 },
                            contentType
                        ).subarray(0, -2);
                        const keys: Buffer[] = props.tab.cachedDBKeys[contentType].filter((existingKey: Buffer): boolean =>
                            existingKey.subarray(0, key.length).equals(key)
                        );
                        if (keys.length) existingKeys.push([keys, contentType]);
                        break;
                    }
                    default:
                        console.error(new Error(`Missing handling for chunk key entry content type: ${contentType as string}`));
                }
            }
        }
        return (
            <ControlledMenu
                anchorPoint={worldEditor2DChunkContextMenu_anchorPoint}
                state={worldEditor2DChunkContextMenu_isOpen ? "open" : "closed"}
                direction="right"
                onClose={(): void => void worldEditor2DChunkContextMenu_setOpen(false)}
            >
                <MenuItem
                    title="Copy block coordinates to clipboard"
                    onClick={(): void => {
                        clipboard.writeText(
                            `${targetChunkDetails.block.x} ${
                                height !== undefined ?
                                    minHeight !== undefined ?
                                        `${height - 1 + minHeight}`
                                    :   `${height - 1}`
                                :   "~"
                            } ${targetChunkDetails.block.z}`
                        );
                    }}
                >
                    X: {formatter.format(targetChunkDetails.block.x)} Y:{" "}
                    {height !== undefined ?
                        minHeight !== undefined ?
                            height === 0 ?
                                `void (${formatter.format(height - 1 + minHeight)})`
                            :   `${formatter.format(height - 1 + minHeight)}`
                        : height === 0 ?
                            "void"
                        :   `${formatter.format(height - 1)} (if minY=0)`
                    :   "N/A"}{" "}
                    Z: {formatter.format(targetChunkDetails.block.z)}
                    {/* <img
                        src="resource://images/ui/glyphs/Copy_16x.png"
                        style={{ width: "16px", imageRendering: "pixelated", marginLeft: 2 }}
                        aria-hidden="true"
                    /> */}
                </MenuItem>
                {/* <MenuItem title="Copy biome to clipboard" disabled>
                    Biome:{" "}
                    {
                        // TODO
                    }
                </MenuItem> */}
                <MenuDivider />

                {typeof chunksDat === "object" && ["overworld", 0].includes(targetChunkDetails.dimension) && (
                    <MenuItem
                        onClick={(): void => {
                            props.tab.openTab({
                                contentType: "Unknown",
                                icon: "auto",
                                name: `chunks.dat (${targetChunkDetails.chunk.x}, ${targetChunkDetails.chunk.z})`,
                                parentTab: props.tab,
                                target: {
                                    type: "ChunksDatEntry",
                                    chunk: targetChunkDetails.chunk,
                                },
                            });
                        }}
                        disabled={
                            targetChunkDetails.chunk.x < 0 ||
                            targetChunkDetails.chunk.z < 0 ||
                            targetChunkDetails.chunk.x >= 32 ||
                            targetChunkDetails.chunk.z >= 32
                        }
                    >
                        Open chunks.dat entry
                        {/* {(
                            targetChunkDetails.chunk.x < 0 ||
                            targetChunkDetails.chunk.z < 0 ||
                            targetChunkDetails.chunk.x >= 32 ||
                            targetChunkDetails.chunk.z >= 32
                        ) ?
                            " (out of bounds)"
                        :   ""} */}
                    </MenuItem>
                )}
                {props.tab.db && (
                    <SubMenu label="Open LevelDB entry...">
                        {existingKeys.map(
                            ([rawKey, contentType]: [rawKey: Buffer | Buffer[], contentType: MCDBChunkLinkedContentType]): JSX.Element =>
                                rawKey instanceof Array ?
                                    <SubMenu label={contentType}>
                                        {rawKey.map((key: Buffer): JSX.Element => {
                                            const displayKey: string = getKeyDisplayName(key);
                                            return (
                                                <MenuItem
                                                    onClick={(): void => {
                                                        props.tab.openTab({
                                                            contentType,
                                                            icon: "auto",
                                                            name: displayKey,
                                                            parentTab: props.tab,
                                                            target: {
                                                                type: "LevelDBEntry",
                                                                key,
                                                            },
                                                        });
                                                    }}
                                                >
                                                    {displayKey}
                                                </MenuItem>
                                            );
                                        })}
                                    </SubMenu>
                                :   <MenuItem
                                        onClick={(): void => {
                                            props.tab.openTab({
                                                contentType,
                                                icon: "auto",
                                                name: getKeyDisplayName(rawKey),
                                                parentTab: props.tab,
                                                target: {
                                                    type: "LevelDBEntry",
                                                    key: rawKey,
                                                },
                                            });
                                        }}
                                    >
                                        {contentType}
                                    </MenuItem>
                        )}
                        {existingKeys.length === 0 &&
                            (noCachedDBKeys ?
                                <MenuItem disabled>The DB keys cache has not been loaded yet.</MenuItem>
                            :   <MenuItem disabled>No LevelDB entries found for this chunk.</MenuItem>)}
                    </SubMenu>
                )}
                <MenuDivider />

                {/* TODO */}
                {/* <MenuHeader>Cave Biomes</MenuHeader>
                <MenuDivider /> */}

                <MenuHeader>Chunk</MenuHeader>
                <MenuItem
                    title="Copy chunk coordinates to clipboard"
                    onClick={(): void => {
                        clipboard.writeText(`${targetChunkDetails.chunk.x} ${targetChunkDetails.chunk.z}`);
                    }}
                >
                    X: {targetChunkDetails.chunk.x} Z: {targetChunkDetails.chunk.z}
                </MenuItem>
                <MenuItem
                    title="Copy chunk boundaries to clipboard"
                    onClick={(): void => {
                        clipboard.writeText(
                            `${targetChunkDetails.chunk.x * 16} ${targetChunkDetails.chunk.z * 16} -> ${targetChunkDetails.chunk.x * 16 + 15} ${targetChunkDetails.chunk.z * 16 + 15}`
                        );
                    }}
                >
                    ({formatter.format(targetChunkDetails.chunk.x * 16)} / {formatter.format(targetChunkDetails.chunk.z * 16)}) &#x2212;&gt; (
                    {formatter.format(targetChunkDetails.chunk.x * 16 + 15)} / {formatter.format(targetChunkDetails.chunk.z * 16 + 15)})
                </MenuItem>
                <MenuDivider />

                {netherScale === undefined ?
                    null
                : ["overworld", 0].includes(targetChunkDetails.dimension) ?
                    <>
                        <MenuHeader>Nether</MenuHeader>
                        <MenuItem
                            title="Copy Nether block coordinates to clipboard"
                            onClick={(): void => {
                                if (netherScale === undefined) return;
                                clipboard.writeText(
                                    `${Math.floor((targetChunkDetails.rawPosition.x * 16) / (netherScale ?? 8))} ${Math.floor((targetChunkDetails.rawPosition.y * 16) / (netherScale ?? 8))}`
                                );
                            }}
                        >
                            X: {formatter.format(Math.floor((targetChunkDetails.rawPosition.x * 16) / (netherScale ?? 8)))} Z:{" "}
                            {formatter.format(Math.floor((targetChunkDetails.rawPosition.y * 16) / (netherScale ?? 8)))}
                        </MenuItem>
                        <MenuItem
                            title="Copy Nether chunk coordinates to clipboard"
                            onClick={(): void => {
                                if (netherScale === undefined) return;
                                clipboard.writeText(
                                    `${Math.floor(targetChunkDetails.rawPosition.x / (netherScale ?? 8))} ${Math.floor(targetChunkDetails.rawPosition.y / (netherScale ?? 8))}`
                                );
                            }}
                        >
                            Chunk: X: {formatter.format(Math.floor(targetChunkDetails.rawPosition.x / (netherScale ?? 8)))} Z:{" "}
                            {formatter.format(Math.floor(targetChunkDetails.rawPosition.y / (netherScale ?? 8)))}
                        </MenuItem>
                        <MenuItem
                            title="Copy Nether chunk boundaries to clipboard"
                            onClick={(): void => {
                                if (netherScale === undefined) return;
                                clipboard.writeText(
                                    `${Math.floor(targetChunkDetails.rawPosition.x / (netherScale ?? 8)) * 16} ${Math.floor(targetChunkDetails.rawPosition.y / (netherScale ?? 8)) * 16} -> ${Math.floor(targetChunkDetails.rawPosition.x / (netherScale ?? 8)) * 16 + 15} ${Math.floor(targetChunkDetails.rawPosition.y / (netherScale ?? 8)) * 16 + 15}`
                                );
                            }}
                        >
                            ({formatter.format(Math.floor(targetChunkDetails.rawPosition.x / (netherScale ?? 8)) * 16)} /{" "}
                            {formatter.format(Math.floor(targetChunkDetails.rawPosition.y / (netherScale ?? 8)) * 16)}) &#x2212;&gt; (
                            {formatter.format(Math.floor(targetChunkDetails.rawPosition.x / (netherScale ?? 8)) * 16 + 15)} /{" "}
                            {formatter.format(Math.floor(targetChunkDetails.rawPosition.y / (netherScale ?? 8)) * 16 + 15)})
                        </MenuItem>
                        <MenuItem
                            title={
                                !engineRef.current?.instance ?
                                    "The 2D renderer engine is not ready yet."
                                :   "Brings you to the associated location in the Nether dimension on the map"
                            }
                            onClick={(): void => {
                                if (levelDatLoaded === true && netherScale === undefined) {
                                    void dialog.showMessageBox({
                                        type: "error",
                                        title: "Error",
                                        message: "The nether scale was not loaded properly.",
                                        buttons: ["OK"],
                                        noLink: true,
                                    });
                                    return;
                                }
                                if (netherScale === undefined) {
                                    void dialog.showMessageBox({
                                        type: "error",
                                        title: "Error",
                                        message: "The nether scale has not been loaded yet.",
                                        buttons: ["OK"],
                                        noLink: true,
                                    });
                                    return;
                                }
                                // if (netherScale === null) {
                                //     void dialog.showMessageBox({
                                //         type: "error",
                                //         title: "Error",
                                //         message: "The nether scale could not be determined.",
                                //         buttons: ["OK"],
                                //         noLink: true,
                                //     });
                                //     return;
                                // }
                                if (!engineRef.current?.instance) {
                                    void dialog.showMessageBox({
                                        type: "error",
                                        title: "Error",
                                        message: `The 2D renderer engine is not ready yet.`,
                                        buttons: ["OK"],
                                        noLink: true,
                                    });
                                    return;
                                }
                                props.dataStorageObject.worldEditor2D.dimension = "nether";
                                reloadMap(false, "renderFrame");
                                engineRef.current.instance.goCoords(
                                    targetChunkDetails.rawPosition.x / (netherScale ?? 8),
                                    targetChunkDetails.rawPosition.y / (netherScale ?? 8),
                                    config.views.world.modeSettings["2D"].mapGoToPositionAnimationDuration
                                );
                            }}
                            disabled={!engineRef.current?.instance}
                        >
                            Go to Nether coordinates
                        </MenuItem>
                        <MenuDivider />
                    </>
                : ["nether", 1].includes(targetChunkDetails.dimension) ?
                    <>
                        <MenuHeader>Overworld</MenuHeader>
                        <MenuItem
                            title="Copy Overworld block coordinates to clipboard"
                            onClick={(): void => {
                                if (netherScale === undefined) return;
                                clipboard.writeText(
                                    `${Math.floor(targetChunkDetails.rawPosition.x * 16 * (netherScale ?? 8))} ${Math.floor(targetChunkDetails.rawPosition.y * 16 * (netherScale ?? 8))}`
                                );
                            }}
                        >
                            X: {formatter.format(Math.floor(targetChunkDetails.rawPosition.x * 16 * (netherScale ?? 8)))} Z:{" "}
                            {formatter.format(Math.floor(targetChunkDetails.rawPosition.y * 16 * (netherScale ?? 8)))}
                        </MenuItem>
                        <MenuItem
                            title="Copy Overworld chunk coordinates to clipboard"
                            onClick={(): void => {
                                if (netherScale === undefined) return;
                                clipboard.writeText(
                                    `${Math.floor(targetChunkDetails.rawPosition.x * (netherScale ?? 8))} ${Math.floor(targetChunkDetails.rawPosition.y * (netherScale ?? 8))}`
                                );
                            }}
                        >
                            Chunk: X: {formatter.format(Math.floor(targetChunkDetails.rawPosition.x * (netherScale ?? 8)))} Z:{" "}
                            {formatter.format(Math.floor(targetChunkDetails.rawPosition.y * (netherScale ?? 8)))}
                        </MenuItem>
                        <MenuItem
                            title="Copy Overworld chunk boundaries to clipboard"
                            onClick={(): void => {
                                if (netherScale === undefined) return;
                                clipboard.writeText(
                                    `${Math.floor(targetChunkDetails.rawPosition.x * (netherScale ?? 8)) * 16} ${Math.floor(targetChunkDetails.rawPosition.y * (netherScale ?? 8)) * 16} -> ${Math.floor(targetChunkDetails.rawPosition.x * (netherScale ?? 8)) * 16 + 15} ${Math.floor(targetChunkDetails.rawPosition.y * (netherScale ?? 8)) * 16 + 15}`
                                );
                            }}
                        >
                            ({formatter.format(Math.floor(targetChunkDetails.rawPosition.x * (netherScale ?? 8)) * 16)} /{" "}
                            {formatter.format(Math.floor(targetChunkDetails.rawPosition.y * (netherScale ?? 8)) * 16)}) &#x2212;&gt; (
                            {formatter.format(Math.floor(targetChunkDetails.rawPosition.x * (netherScale ?? 8)) * 16 + 15)} /{" "}
                            {formatter.format(Math.floor(targetChunkDetails.rawPosition.y * (netherScale ?? 8)) * 16 + 15)})
                        </MenuItem>
                        <MenuItem
                            title={
                                !engineRef.current?.instance ?
                                    "The 2D renderer engine is not ready yet."
                                :   "Brings you to the associated location in the Overworld dimension on the map"
                            }
                            onClick={(): void => {
                                if (levelDatLoaded === true && netherScale === undefined) {
                                    void dialog.showMessageBox({
                                        type: "error",
                                        title: "Error",
                                        message: "The nether scale was not loaded properly.",
                                        buttons: ["OK"],
                                        noLink: true,
                                    });
                                    return;
                                }
                                if (netherScale === undefined) {
                                    void dialog.showMessageBox({
                                        type: "error",
                                        title: "Error",
                                        message: "The nether scale has not been loaded yet.",
                                        buttons: ["OK"],
                                        noLink: true,
                                    });
                                    return;
                                }
                                // if (netherScale === null) {
                                //     void dialog.showMessageBox({
                                //         type: "error",
                                //         title: "Error",
                                //         message: "The nether scale could not be determined.",
                                //         buttons: ["OK"],
                                //         noLink: true,
                                //     });
                                //     return;
                                // }
                                if (!engineRef.current?.instance) {
                                    void dialog.showMessageBox({
                                        type: "error",
                                        title: "Error",
                                        message: `The 2D renderer engine is not ready yet.`,
                                        buttons: ["OK"],
                                        noLink: true,
                                    });
                                    return;
                                }
                                props.dataStorageObject.worldEditor2D.dimension = "overworld";
                                reloadMap(false, "renderFrame");
                                engineRef.current.instance.goCoords(
                                    targetChunkDetails.rawPosition.x * (netherScale ?? 8),
                                    targetChunkDetails.rawPosition.y * (netherScale ?? 8),
                                    config.views.world.modeSettings["2D"].mapGoToPositionAnimationDuration
                                );
                            }}
                            disabled={!engineRef.current?.instance}
                        >
                            Go to Overworld coordinates
                        </MenuItem>
                        <MenuDivider />
                    </>
                :   null}

                <>
                    {/* TODO */}
                    <SubMenu label="Utilities..." itemProps={{ hidden: true }}>
                        <MenuItem
                            title="Sets the entire chunk to a chosen biome"
                            onClick={(): void => {
                                // TODO
                            }}
                            hidden
                        >
                            Set biome for entire chunk
                        </MenuItem>
                        {/* IDEA: Maybe add a create chunk ban option, or maybe have that burried in a deeper submenu. */}
                    </SubMenu>
                    <MenuDivider hidden />
                </>

                <MenuItem
                    title="Reload the data for this chunk"
                    onClick={(): void => {
                        cachedChunkColorData.get(targetChunkDetails.chunk.x)?.delete(targetChunkDetails.chunk.z);
                        delete cachedChunkImageBitmaps[targetChunkDetails.chunk.x]?.[targetChunkDetails.chunk.z];
                        if (
                            chunksDat !== "loading" &&
                            chunksDat !== false &&
                            [0, "overworld"].includes(targetChunkDetails.dimension) &&
                            targetChunkDetails.chunk.x >= 0 &&
                            targetChunkDetails.chunk.z >= 0 &&
                            targetChunkDetails.chunk.x < 32 &&
                            targetChunkDetails.chunk.z < 32
                        ) {
                            chunksDat = "loading";
                            void loadChunksDat();
                        }
                    }}
                >
                    Reload chunk
                </MenuItem>
                <MenuItem
                    title="Deletes this chunk's associated LevelDB entries and data"
                    onClick={async (): Promise<void> => {
                        // FIXME: This does not delete entities that are in the Digest.
                        if (
                            !props.tab.db &&
                            (typeof chunksDat !== "object" ||
                                ![0, "overworld"].includes(targetChunkDetails.dimension) ||
                                targetChunkDetails.chunk.x < 0 ||
                                targetChunkDetails.chunk.z < 0 ||
                                targetChunkDetails.chunk.x >= 32 ||
                                targetChunkDetails.chunk.z >= 32)
                        ) {
                            return;
                        }
                        if (config.views.world.modeSettings["2D"].showChunkDeletionWarnings) {
                            const confirmationResult: MessageBoxReturnValue = await dialog.showMessageBox({
                                type: "warning",
                                title: "Deleting Chunk",
                                message: `Are you sure you want to delete this chunk's LevelDB entries and data?`,
                                detail: "This action cannot be undone.",
                                buttons: ["Proceed", "Cancel"],
                                noLink: true,
                                defaultId: 1,
                                cancelId: 1,
                                checkboxChecked: false,
                                checkboxLabel: "Do not show this message again",
                            });
                            if (confirmationResult.checkboxChecked) config.views.world.modeSettings["2D"].showChunkDeletionWarnings = false;
                            if (confirmationResult.response === 1) return;
                        }
                        wipeChunkFromChunksDat: if (typeof chunksDat === "object") {
                            const chunkData = chunksDat.value.chunks.value.value[targetChunkDetails.chunk.x]?.value[targetChunkDetails.chunk.z];
                            if (!chunkData) break wipeChunkFromChunksDat;
                            chunkData.block_ids.value.value.length = 0;
                            chunkData.block_data.value.value.length = 0;
                            chunkData.sky_light.value.value.length = 0;
                            chunkData.block_light.value.value.length = 0;
                            chunkData.update_map.value.value.length = 0;
                            chunkData.extra_data.value.value.length = 0;
                            await writeFile(
                                path.join(props.tab.tempPath ?? props.tab.path, "chunks.dat"),
                                entryContentTypeToFormatMap.ChunksDat.serialize(chunksDat)
                            );
                            props.tab.setFileAsModified("chunks.dat");
                            cachedChunkColorData.get(targetChunkDetails.chunk.x)?.delete(targetChunkDetails.chunk.z);
                            delete cachedChunkImageBitmaps[targetChunkDetails.chunk.x]?.[targetChunkDetails.chunk.z];
                        }
                        if (props.tab.db) {
                            for (const [key, contentType] of existingKeys) {
                                if (key instanceof Array) {
                                    for (const currentKey of key) {
                                        void props.tab.db.delete(currentKey).then((success: boolean): void => {
                                            if (!success) return;
                                            props.tab.setLevelDBIsModified();
                                            if (contentType === "Data3D" && data3dKeyCount) {
                                                data3dKeySet.delete(currentKey.toString("hex"));
                                                data3dKeyCount = data3dKeySet.size;
                                                cachedChunkColorData.get(targetChunkDetails.chunk.x)?.delete(targetChunkDetails.chunk.z);
                                                delete cachedChunkImageBitmaps[targetChunkDetails.chunk.x]?.[targetChunkDetails.chunk.z];
                                            } else if (contentType === "Data2D" && data2dKeyCount) {
                                                data2dKeySet.delete(currentKey.toString("hex"));
                                                data2dKeyCount = data2dKeySet.size;
                                                cachedChunkColorData.get(targetChunkDetails.chunk.x)?.delete(targetChunkDetails.chunk.z);
                                                delete cachedChunkImageBitmaps[targetChunkDetails.chunk.x]?.[targetChunkDetails.chunk.z];
                                            } else if (contentType === "Data2DLegacy" && data2dLegacyKeyCount) {
                                                data2dLegacyKeySet.delete(currentKey.toString("hex"));
                                                data2dLegacyKeyCount = data2dLegacyKeySet.size;
                                                cachedChunkColorData.get(targetChunkDetails.chunk.x)?.delete(targetChunkDetails.chunk.z);
                                                delete cachedChunkImageBitmaps[targetChunkDetails.chunk.x]?.[targetChunkDetails.chunk.z];
                                            } else if (contentType === "LegacyTerrain" && legacyTerrainKeyCount) {
                                                legacyTerrainKeySet.delete(currentKey.toString("hex"));
                                                legacyTerrainKeyCount = legacyTerrainKeySet.size;
                                                cachedChunkColorData.get(targetChunkDetails.chunk.x)?.delete(targetChunkDetails.chunk.z);
                                                delete cachedChunkImageBitmaps[targetChunkDetails.chunk.x]?.[targetChunkDetails.chunk.z];
                                            }
                                            if (!props.tab.cachedDBKeys) return;
                                            const keyIndex: number = props.tab.cachedDBKeys[contentType].findIndex((dbKey): boolean =>
                                                dbKey.equals(currentKey)
                                            );
                                            if (keyIndex === -1) return;
                                            props.tab.cachedDBKeys[contentType].splice(keyIndex, 1);
                                        });
                                    }
                                    continue;
                                }
                                void props.tab.db.delete(key).then((success: boolean): void => {
                                    if (!success) return;
                                    props.tab.setLevelDBIsModified();
                                    if (contentType === "Data3D" && data3dKeyCount) {
                                        data3dKeySet.delete(key.toString("hex"));
                                        data3dKeyCount = data3dKeySet.size;
                                        cachedChunkColorData.get(targetChunkDetails.chunk.x)?.delete(targetChunkDetails.chunk.z);
                                        delete cachedChunkImageBitmaps[targetChunkDetails.chunk.x]?.[targetChunkDetails.chunk.z];
                                    } else if (contentType === "Data2D" && data2dKeyCount) {
                                        data2dKeySet.delete(key.toString("hex"));
                                        data2dKeyCount = data2dKeySet.size;
                                        cachedChunkColorData.get(targetChunkDetails.chunk.x)?.delete(targetChunkDetails.chunk.z);
                                        delete cachedChunkImageBitmaps[targetChunkDetails.chunk.x]?.[targetChunkDetails.chunk.z];
                                    } else if (contentType === "Data2DLegacy" && data2dLegacyKeyCount) {
                                        data2dLegacyKeySet.delete(key.toString("hex"));
                                        data2dLegacyKeyCount = data2dLegacyKeySet.size;
                                        cachedChunkColorData.get(targetChunkDetails.chunk.x)?.delete(targetChunkDetails.chunk.z);
                                        delete cachedChunkImageBitmaps[targetChunkDetails.chunk.x]?.[targetChunkDetails.chunk.z];
                                    } else if (contentType === "LegacyTerrain" && legacyTerrainKeyCount) {
                                        legacyTerrainKeySet.delete(key.toString("hex"));
                                        legacyTerrainKeyCount = legacyTerrainKeySet.size;
                                        cachedChunkColorData.get(targetChunkDetails.chunk.x)?.delete(targetChunkDetails.chunk.z);
                                        delete cachedChunkImageBitmaps[targetChunkDetails.chunk.x]?.[targetChunkDetails.chunk.z];
                                    }
                                    if (!props.tab.cachedDBKeys) return;
                                    const keyIndex: number = props.tab.cachedDBKeys[contentType].findIndex((dbKey): boolean => dbKey.equals(key));
                                    if (keyIndex === -1) return;
                                    props.tab.cachedDBKeys[contentType].splice(keyIndex, 1);
                                });
                            }
                        }
                    }}
                    disabled={
                        !existingKeys.length &&
                        (typeof chunksDat !== "object" ||
                            targetChunkDetails.chunk.x < 0 ||
                            targetChunkDetails.chunk.z < 0 ||
                            targetChunkDetails.chunk.x >= 32 ||
                            targetChunkDetails.chunk.z >= 32 ||
                            ![0, "overworld"].includes(targetChunkDetails.dimension))
                    }
                    hidden={props.readonly}
                >
                    Delete chunk
                </MenuItem>
            </ControlledMenu>
        );
    }
    interface MapOverlayImageContextMenu_TargetImageDetails {
        readonly dimension: Dimension | number;
        readonly rawPosition: Vector2;
        readonly hitTestFirstResult: import("@canvas-tile-engine/core").HitResult<HTMLImageElement> & { item: WorldEditor2DMapImageItem };
        readonly hitTestResults: (import("@canvas-tile-engine/core").HitResult<HTMLImageElement> & { item: WorldEditor2DMapImageItem })[];
    }
    interface MapOverlayImageContextMenuInteraction extends BaseContextMenuInteraction {
        targetImageDetails: MapOverlayImageContextMenu_TargetImageDetails | undefined;
    }
    const mapOverlayImageContextMenuInteractionRef: RefObject<MapOverlayImageContextMenuInteraction> = useRef<MapOverlayImageContextMenuInteraction>(null);
    function MapOverlayImageContextMenu({ interactionRef }: { interactionRef: RefObject<MapOverlayImageContextMenuInteraction> }): JSX.Element {
        const [worldEditor2DMapOverlayImageContextMenu_isOpen, worldEditor2DMapOverlayImageContextMenu_setOpen] = useState(false);
        const [worldEditor2DMapOverlayImageContextMenu_anchorPoint, worldEditor2DMapOverlayImageContextMenu_setAnchorPoint] = useState({ x: 0, y: 0 });
        const [targetImageDetails, setTargetImageDetails] = useState<MapOverlayImageContextMenu_TargetImageDetails | undefined>(undefined);
        const [currentMetaItem, setCurrentMetaItem] = useState<{ itemIndex: number; meta: WorldEditor2DMapImageItem["meta"] } | undefined>(undefined);

        interactionRef.current = {
            openContextMenu(anchorPoint: Vector2): void {
                worldEditor2DMapOverlayImageContextMenu_setAnchorPoint(anchorPoint);
                worldEditor2DMapOverlayImageContextMenu_setOpen(true);
            },
            setOpen(isOpen: boolean): void {
                worldEditor2DMapOverlayImageContextMenu_setOpen(isOpen);
            },
            get isOpen(): boolean {
                return worldEditor2DMapOverlayImageContextMenu_isOpen;
            },
            setAnchorPoint(anchorPoint: Vector2): void {
                worldEditor2DMapOverlayImageContextMenu_setAnchorPoint(anchorPoint);
            },
            get anchorPoint(): Vector2 {
                return worldEditor2DMapOverlayImageContextMenu_anchorPoint;
            },
            get targetImageDetails(): MapOverlayImageContextMenu_TargetImageDetails | undefined {
                return targetImageDetails;
            },
            set targetImageDetails(value: MapOverlayImageContextMenu_TargetImageDetails | undefined) {
                setTargetImageDetails(value);
                if (value) {
                    setCurrentMetaItem({
                        itemIndex: value.hitTestResults.findIndex(
                            (result: import("@canvas-tile-engine/core").HitResult<HTMLImageElement>): boolean =>
                                result.handle === value.hitTestFirstResult.handle
                        ),
                        meta: value.hitTestFirstResult.item.meta,
                    });
                } else setCurrentMetaItem(undefined);
            },
        };

        if (!targetImageDetails) {
            return (
                <ControlledMenu
                    anchorPoint={worldEditor2DMapOverlayImageContextMenu_anchorPoint}
                    state={worldEditor2DMapOverlayImageContextMenu_isOpen ? "open" : "closed"}
                    direction="right"
                    onClose={(): void => void worldEditor2DMapOverlayImageContextMenu_setOpen(false)}
                >
                    <MenuItem disabled>No Item Selected</MenuItem>
                </ControlledMenu>
            );
        }

        if (!currentMetaItem) {
            return (
                <ControlledMenu
                    anchorPoint={worldEditor2DMapOverlayImageContextMenu_anchorPoint}
                    state={worldEditor2DMapOverlayImageContextMenu_isOpen ? "open" : "closed"}
                    direction="right"
                    onClose={(): void => void worldEditor2DMapOverlayImageContextMenu_setOpen(false)}
                >
                    <MenuItem disabled>ERROR: currentMetaItem is undefined</MenuItem>
                </ControlledMenu>
            );
        }

        function MenuForItem({ metaItem: { itemIndex, meta } }: { metaItem: { itemIndex: number; meta: WorldEditor2DMapImageItem["meta"] } }): JSX.Element {
            function ItemNavigation(): JSX.Element {
                return (
                    <>
                        {(targetImageDetails?.hitTestResults.length ?? 0) > 1 && (
                            <>
                                <MenuDivider />
                                <MenuItem
                                    title="Switches to the details of the previous item at the clicked location"
                                    onClick={(): void => {
                                        if (!targetImageDetails) return;
                                        let newItemIndex: number = Math.max(0, itemIndex - 1);
                                        if (newItemIndex === itemIndex) return;
                                        while (!targetImageDetails.hitTestResults[newItemIndex]) if (newItemIndex-- < 0) return;
                                        if (!targetImageDetails.hitTestResults[newItemIndex]) return;
                                        setCurrentMetaItem({
                                            itemIndex: newItemIndex,
                                            meta: targetImageDetails.hitTestResults[newItemIndex]!.item.meta,
                                        });
                                        queueMicrotask((): void => void worldEditor2DMapOverlayImageContextMenu_setOpen(true));
                                    }}
                                    disabled={itemIndex <= 0}
                                >
                                    Previous Item
                                </MenuItem>
                                <MenuItem
                                    title="Switches to the details of the next item at the clicked location"
                                    onClick={(): void => {
                                        if (!targetImageDetails) return;
                                        const resultsLength: number = targetImageDetails.hitTestResults.length;
                                        let newItemIndex: number = Math.min(resultsLength - 1, itemIndex + 1);
                                        if (newItemIndex === itemIndex) return;
                                        while (!targetImageDetails.hitTestResults[newItemIndex]) if (newItemIndex++ >= resultsLength) return;
                                        setCurrentMetaItem({
                                            itemIndex: newItemIndex,
                                            meta: targetImageDetails.hitTestResults[newItemIndex]!.item.meta,
                                        });
                                        queueMicrotask((): void => void worldEditor2DMapOverlayImageContextMenu_setOpen(true));
                                    }}
                                    disabled={itemIndex >= (targetImageDetails?.hitTestResults.length ?? 0) - 1}
                                >
                                    Next Item
                                </MenuItem>
                            </>
                        )}
                    </>
                );
            }
            switch (meta.type) {
                case "portal":
                    return (
                        <ControlledMenu
                            anchorPoint={worldEditor2DMapOverlayImageContextMenu_anchorPoint}
                            state={worldEditor2DMapOverlayImageContextMenu_isOpen ? "open" : "closed"}
                            direction="right"
                            onClose={(): void => void worldEditor2DMapOverlayImageContextMenu_setOpen(false)}
                        >
                            <MenuHeader>Portal</MenuHeader>
                            <MenuItem
                                title="Copy block coordinates to clipboard"
                                onClick={(): void => {
                                    clipboard.writeText(`${meta.value.TpX?.value ?? NaN} ${meta.value.TpY?.value ?? NaN} ${meta.value.TpX?.value ?? NaN}`);
                                }}
                            >
                                X: {formatter.format(meta.value.TpX?.value ?? NaN)} Y: {formatter.format(meta.value.TpY?.value ?? NaN)} Z:{" "}
                                {formatter.format(meta.value.TpZ?.value ?? NaN)}
                                {/* <img
                        src="resource://images/ui/glyphs/Copy_16x.png"
                        style={{ width: "16px", imageRendering: "pixelated", marginLeft: 2 }}
                        aria-hidden="true"
                    /> */}
                            </MenuItem>
                            <MenuItem
                                title="Copy raw portal data to clipboard"
                                onClick={(): void => {
                                    clipboard.writeText(JSON.stringify(meta.value));
                                }}
                            >
                                Span: {formatter.format(meta.value.Span?.value ?? NaN)} Xa: {formatter.format(meta.value.Xa?.value ?? NaN)} Za:{" "}
                                {formatter.format(meta.value.Za?.value ?? NaN)}
                                {/* <img
                        src="resource://images/ui/glyphs/Copy_16x.png"
                        style={{ width: "16px", imageRendering: "pixelated", marginLeft: 2 }}
                        aria-hidden="true"
                    /> */}
                            </MenuItem>
                            {/* <MenuDivider /> */}

                            {/* IDEA: Add a thing to use the same algorithms Minecraft uses to resolve what portals are linked to this one. */}
                            {/* IDEA: Add a delete portal entry button. */}

                            <ItemNavigation />
                        </ControlledMenu>
                    );
                case "player":
                    switch (meta.playerType) {
                        case "PlayerDat":
                            return (
                                <ControlledMenu
                                    anchorPoint={worldEditor2DMapOverlayImageContextMenu_anchorPoint}
                                    state={worldEditor2DMapOverlayImageContextMenu_isOpen ? "open" : "closed"}
                                    direction="right"
                                    onClose={(): void => void worldEditor2DMapOverlayImageContextMenu_setOpen(false)}
                                >
                                    <MenuHeader>
                                        Player<span style={{ textTransform: "none" }}> (player.dat)</span>
                                    </MenuHeader>
                                    {meta.newerDataAvailableForPlayer && (
                                        <MenuItem inert>
                                            <span style={{ color: "color-mix(in lab, var(--text-color) 35%, rgba(255, 128, 0, 1))" }}>
                                                Newer data is available for this player
                                            </span>
                                        </MenuItem>
                                    )}
                                    {typeof meta.name === "string" && (
                                        <MenuItem
                                            title="Copy player name to clipboard"
                                            onClick={(): void => {
                                                if (typeof meta.name !== "string") throw new Error("meta.name is not a string.");
                                                clipboard.writeText(meta.name);
                                            }}
                                        >
                                            {meta.name}
                                        </MenuItem>
                                    )}
                                    <MenuItem inert>Host</MenuItem> {/* TEMP: This is just until an always present field is added here. */}
                                    <MenuDivider />
                                    <MenuItem
                                        title="Copy location to clipboard"
                                        onClick={(): void => {
                                            if (meta.serverValue.value.Pos?.type !== "list" || meta.serverValue.value.Pos.value.type !== "float") return;
                                            clipboard.writeText(
                                                `${JSONB.stringify(meta.serverValue.value.Pos.value.value[0] ?? NaN).replace(
                                                    /(?<=^-?\d+)$/,
                                                    ".0"
                                                )} ${JSONB.stringify(meta.serverValue.value.Pos.value.value[1] ?? NaN).replace(
                                                    /(?<=^-?\d+)$/,
                                                    ".0"
                                                )} ${JSONB.stringify(meta.serverValue.value.Pos.value.value[2] ?? NaN).replace(/(?<=^-?\d+)$/, ".0")}`
                                            );
                                        }}
                                    >
                                        {meta.serverValue.value.Pos?.type !== "list" || meta.serverValue.value.Pos.value.type !== "float" ?
                                            "X: N/A Y: N/A Z: N/A"
                                        :   <>
                                                X: {formatter.format(meta.serverValue.value.Pos.value.value[0] ?? NaN)} Y:{" "}
                                                {formatter.format(meta.serverValue.value.Pos.value.value[1] ?? NaN)} Z:{" "}
                                                {formatter.format(meta.serverValue.value.Pos.value.value[2] ?? NaN)}
                                            </>
                                        }
                                        {/* <img
                        src="resource://images/ui/glyphs/Copy_16x.png"
                        style={{ width: "16px", imageRendering: "pixelated", marginLeft: 2 }}
                        aria-hidden="true"
                    /> */}
                                    </MenuItem>
                                    {/* IDEA: Add two copy TP command buttons, one that is a regular TP command to the coordinates (and rotation), and another that is the same as the previous one except it also uses /execute to teleport you to the correct dimension as well. */}
                                    {/* IDEA: Add player name tag (not name, name tag). */}
                                    {/* TODO: Add a chunk indices button. */}
                                    {/* TODO: Add permissions, game mode, permission level, player permission level, and spawn point. */}
                                    {/* TODO: Add more fields here. */}
                                    <MenuDivider />
                                    <MenuItem
                                        title="Opens the file for this player."
                                        onClick={(): void => {
                                            props.tab.openTab({
                                                contentType: "PlayerDat",
                                                icon: "auto",
                                                name: "player.dat",
                                                parentTab: props.tab,
                                                target: { type: "File", path: "player.dat" },
                                            });
                                        }}
                                    >
                                        Open file
                                    </MenuItem>
                                    {/* <MenuDivider /> */}
                                    {/* IDEA: Add a delete player button. */}
                                    <ItemNavigation />
                                </ControlledMenu>
                            );
                        case "LANPlayerDat":
                            return (
                                <ControlledMenu
                                    anchorPoint={worldEditor2DMapOverlayImageContextMenu_anchorPoint}
                                    state={worldEditor2DMapOverlayImageContextMenu_isOpen ? "open" : "closed"}
                                    direction="right"
                                    onClose={(): void => void worldEditor2DMapOverlayImageContextMenu_setOpen(false)}
                                >
                                    <MenuHeader>
                                        Player<span style={{ textTransform: "none" }}> (players/&lt;PlayerID&gt;.dat)</span>
                                    </MenuHeader>
                                    {meta.newerDataAvailableForPlayer && (
                                        <MenuItem inert>
                                            <span style={{ color: "color-mix(in lab, var(--text-color) 35%, rgba(255, 128, 0, 1))" }}>
                                                Newer data is available for this player
                                            </span>
                                        </MenuItem>
                                    )}
                                    {typeof meta.name === "string" && (
                                        <MenuItem
                                            title="Copy player name to clipboard"
                                            onClick={(): void => {
                                                if (typeof meta.name !== "string") throw new Error("meta.name is not a string.");
                                                clipboard.writeText(meta.name);
                                            }}
                                        >
                                            {meta.name}
                                        </MenuItem>
                                    )}
                                    <MenuItem
                                        title="Copy player RakNet ID to clipboard"
                                        onClick={(): void => {
                                            if (typeof meta.rakNetId !== "bigint") throw new Error("meta.name is not a bigint.");
                                            clipboard.writeText(String(meta.rakNetId));
                                        }}
                                    >
                                        RakNet ID: {meta.rakNetId}
                                    </MenuItem>
                                    <MenuDivider />
                                    <MenuItem
                                        title="Copy location to clipboard"
                                        onClick={(): void => {
                                            if (meta.serverValue.value.Pos?.type !== "list" || meta.serverValue.value.Pos.value.type !== "float") return;
                                            clipboard.writeText(
                                                `${JSONB.stringify(meta.serverValue.value.Pos.value.value[0] ?? NaN).replace(
                                                    /(?<=^-?\d+)$/,
                                                    ".0"
                                                )} ${JSONB.stringify(meta.serverValue.value.Pos.value.value[1] ?? NaN).replace(
                                                    /(?<=^-?\d+)$/,
                                                    ".0"
                                                )} ${JSONB.stringify(meta.serverValue.value.Pos.value.value[2] ?? NaN).replace(/(?<=^-?\d+)$/, ".0")}`
                                            );
                                        }}
                                    >
                                        {meta.serverValue.value.Pos?.type !== "list" || meta.serverValue.value.Pos.value.type !== "float" ?
                                            "X: N/A Y: N/A Z: N/A"
                                        :   <>
                                                X: {formatter.format(meta.serverValue.value.Pos.value.value[0] ?? NaN)} Y:{" "}
                                                {formatter.format(meta.serverValue.value.Pos.value.value[1] ?? NaN)} Z:{" "}
                                                {formatter.format(meta.serverValue.value.Pos.value.value[2] ?? NaN)}
                                            </>
                                        }
                                        {/* <img
                        src="resource://images/ui/glyphs/Copy_16x.png"
                        style={{ width: "16px", imageRendering: "pixelated", marginLeft: 2 }}
                        aria-hidden="true"
                    /> */}
                                    </MenuItem>
                                    {/* IDEA: Add two copy TP command buttons, one that is a regular TP command to the coordinates (and rotation), and another that is the same as the previous one except it also uses /execute to teleport you to the correct dimension as well. */}
                                    {/* IDEA: Add player name tag (not name, name tag). */}
                                    {/* TODO: Add a chunk indices button. */}
                                    {/* TODO: Add permissions, game mode, permission level, player permission level, and spawn point. */}
                                    {/* TODO: Add more fields here. */}
                                    <MenuDivider />
                                    <MenuItem
                                        title="Opens the file for this player."
                                        onClick={(): void => {
                                            props.tab.openTab({
                                                contentType: "LANPlayerDat",
                                                icon: "auto",
                                                name: `players/${meta.rakNetId}.dat`,
                                                parentTab: props.tab,
                                                target: { type: "File", path: `players/${meta.rakNetId}.dat` },
                                            });
                                        }}
                                    >
                                        Open file
                                    </MenuItem>
                                    {/* <MenuDivider /> */}
                                    {/* IDEA: Add a delete player button. */}
                                    <ItemNavigation />
                                </ControlledMenu>
                            );
                        case "LevelDatPlayer":
                            return (
                                <ControlledMenu
                                    anchorPoint={worldEditor2DMapOverlayImageContextMenu_anchorPoint}
                                    state={worldEditor2DMapOverlayImageContextMenu_isOpen ? "open" : "closed"}
                                    direction="right"
                                    onClose={(): void => void worldEditor2DMapOverlayImageContextMenu_setOpen(false)}
                                >
                                    <MenuHeader>
                                        Player<span style={{ textTransform: "none" }}> (level.dat)</span>
                                    </MenuHeader>
                                    {meta.newerDataAvailableForPlayer && (
                                        <MenuItem inert>
                                            <span style={{ color: "color-mix(in lab, var(--text-color) 35%, rgba(255, 128, 0, 1))" }}>
                                                Newer data is available for this player
                                            </span>
                                        </MenuItem>
                                    )}
                                    {typeof meta.name === "string" && (
                                        <MenuItem
                                            title="Copy player name to clipboard"
                                            onClick={(): void => {
                                                if (typeof meta.name !== "string") throw new Error("meta.name is not a string.");
                                                clipboard.writeText(meta.name);
                                            }}
                                        >
                                            {meta.name}
                                        </MenuItem>
                                    )}
                                    <MenuItem inert>Host</MenuItem> {/* TEMP: This is just until an always present field is added here. */}
                                    <MenuDivider />
                                    <MenuItem
                                        title="Copy location to clipboard"
                                        onClick={(): void => {
                                            if (meta.serverValue.value.Pos?.type !== "list" || meta.serverValue.value.Pos.value.type !== "float") return;
                                            clipboard.writeText(
                                                `${JSONB.stringify(meta.serverValue.value.Pos.value.value[0] ?? NaN).replace(
                                                    /(?<=^-?\d+)$/,
                                                    ".0"
                                                )} ${JSONB.stringify(meta.serverValue.value.Pos.value.value[1] ?? NaN).replace(
                                                    /(?<=^-?\d+)$/,
                                                    ".0"
                                                )} ${JSONB.stringify(meta.serverValue.value.Pos.value.value[2] ?? NaN).replace(/(?<=^-?\d+)$/, ".0")}`
                                            );
                                        }}
                                    >
                                        {meta.serverValue.value.Pos?.type !== "list" || meta.serverValue.value.Pos.value.type !== "float" ?
                                            "X: N/A Y: N/A Z: N/A"
                                        :   <>
                                                X: {formatter.format(meta.serverValue.value.Pos.value.value[0] ?? NaN)} Y:{" "}
                                                {formatter.format(meta.serverValue.value.Pos.value.value[1] ?? NaN)} Z:{" "}
                                                {formatter.format(meta.serverValue.value.Pos.value.value[2] ?? NaN)}
                                            </>
                                        }
                                        {/* <img
                        src="resource://images/ui/glyphs/Copy_16x.png"
                        style={{ width: "16px", imageRendering: "pixelated", marginLeft: 2 }}
                        aria-hidden="true"
                    /> */}
                                    </MenuItem>
                                    {/* IDEA: Add two copy TP command buttons, one that is a regular TP command to the coordinates (and rotation), and another that is the same as the previous one except it also uses /execute to teleport you to the correct dimension as well. */}
                                    {/* IDEA: Add player name tag (not name, name tag). */}
                                    {/* TODO: Add a chunk indices button. */}
                                    {/* TODO: Add permissions, game mode, permission level, player permission level, and spawn point. */}
                                    {/* TODO: Add more fields here. */}
                                    <MenuDivider />
                                    <MenuItem
                                        title="Opens the file for this player."
                                        onClick={(): void => {
                                            props.tab.openTab({
                                                contentType: "LevelDat",
                                                icon: "auto",
                                                name: "level.dat",
                                                parentTab: props.tab,
                                                specialTabID: "world-settings",
                                                target: { type: "File", path: "level.dat" },
                                            });
                                        }}
                                    >
                                        Open file
                                    </MenuItem>
                                    {/* <MenuDivider /> */}
                                    {/* IDEA: Add a delete player button. */}
                                    <ItemNavigation />
                                </ControlledMenu>
                            );
                        case "LegacyConsolePlayer":
                            return (
                                <ControlledMenu
                                    anchorPoint={worldEditor2DMapOverlayImageContextMenu_anchorPoint}
                                    state={worldEditor2DMapOverlayImageContextMenu_isOpen ? "open" : "closed"}
                                    direction="right"
                                    onClose={(): void => void worldEditor2DMapOverlayImageContextMenu_setOpen(false)}
                                >
                                    <MenuHeader>
                                        Player<span style={{ textTransform: "none" }}> (Legacy Console)</span>
                                    </MenuHeader>
                                    {meta.newerDataAvailableForPlayer && (
                                        <MenuItem inert>
                                            <span style={{ color: "color-mix(in lab, var(--text-color) 35%, rgba(255, 128, 0, 1))" }}>
                                                Newer data is available for this player
                                            </span>
                                        </MenuItem>
                                    )}
                                    {typeof meta.name === "string" && (
                                        <MenuItem
                                            title="Copy player name to clipboard"
                                            onClick={(): void => {
                                                if (typeof meta.name !== "string") throw new Error("meta.name is not a string.");
                                                clipboard.writeText(meta.name);
                                            }}
                                        >
                                            {meta.name}
                                        </MenuItem>
                                    )}
                                    <MenuItem
                                        title="Copy player UUID to clipboard"
                                        onClick={(): void => {
                                            if (meta.serverValue.value.UniqueID?.type !== "long") {
                                                // TEMP
                                                throw new Error("meta.serverValue.value.UniqueID is not a long.");
                                            }
                                            clipboard.writeText(String(toLong(meta.serverValue.value.UniqueID.value)));
                                        }}
                                    >
                                        UUID:{" "}
                                        {meta.serverValue.value.UniqueID?.type === "long" ?
                                            toLong(meta.serverValue.value.UniqueID.value)
                                        :   <span style={{ color: "red" }}>N/A</span>}
                                    </MenuItem>
                                    <MenuDivider />
                                    <MenuItem
                                        title="Copy location to clipboard"
                                        onClick={(): void => {
                                            if (meta.serverValue.value.Pos?.type !== "list" || meta.serverValue.value.Pos.value.type !== "float") return;
                                            clipboard.writeText(
                                                `${JSONB.stringify((meta.serverValue.value.Pos.value.value as number[]) /* TEMP */[0] ?? NaN).replace(
                                                    /(?<=^-?\d+)$/,
                                                    ".0"
                                                )} ${JSONB.stringify((meta.serverValue.value.Pos.value.value as number[]) /* TEMP */[1] ?? NaN).replace(
                                                    /(?<=^-?\d+)$/,
                                                    ".0"
                                                )} ${JSONB.stringify((meta.serverValue.value.Pos.value.value as number[]) /* TEMP */[2] ?? NaN).replace(
                                                    /(?<=^-?\d+)$/,
                                                    ".0"
                                                )}`
                                            );
                                        }}
                                    >
                                        {meta.serverValue.value.Pos?.type !== "list" || meta.serverValue.value.Pos.value.type !== "float" ?
                                            "X: N/A Y: N/A Z: N/A"
                                        :   <>
                                                X: {formatter.format((meta.serverValue.value.Pos.value.value as number[]) /* TEMP */[0] ?? NaN)} Y:{" "}
                                                {formatter.format((meta.serverValue.value.Pos.value.value as number[]) /* TEMP */[1] ?? NaN)} Z:{" "}
                                                {formatter.format((meta.serverValue.value.Pos.value.value as number[]) /* TEMP */[2] ?? NaN)}
                                            </>
                                        }
                                        {/* <img
                        src="resource://images/ui/glyphs/Copy_16x.png"
                        style={{ width: "16px", imageRendering: "pixelated", marginLeft: 2 }}
                        aria-hidden="true"
                    /> */}
                                    </MenuItem>
                                    {/* IDEA: Add two copy TP command buttons, one that is a regular TP command to the coordinates (and rotation), and another that is the same as the previous one except it also uses /execute to teleport you to the correct dimension as well. */}
                                    {/* IDEA: Add player name tag (not name, name tag). */}
                                    {/* TODO: Add a chunk indices button. */}
                                    {/* TODO: Add permissions, game mode, permission level, player permission level, and spawn point. */}
                                    {/* TODO: Add more fields here. */}
                                    <MenuDivider />
                                    <MenuItem
                                        title="Opens the LevelDB entry for this player."
                                        onClick={(): void => {
                                            props.tab.openTab({
                                                contentType: "LegacyConsolePlayer",
                                                icon: "auto",
                                                name: getKeyDisplayName(meta.serverKey),
                                                parentTab: props.tab,
                                                target: {
                                                    type: "LevelDBEntry",
                                                    key: meta.serverKey,
                                                },
                                            });
                                        }}
                                    >
                                        {/* IDEA: Maybe make this a submenu which shows both the server key and the client keys, or add a separate dedicated submenu for opening client keys. */}
                                        Open LevelDB entry
                                    </MenuItem>

                                    {/* TODO: See if LegacyConsolePlayer keys had corresponding ClientPlayer keys. */}
                                    {/* {meta.clientValues?.length && (
                                        <>
                                            <MenuDivider />
                                            <MenuHeader>Client ({meta.clientValues.length})</MenuHeader>
                                            {meta.clientValues.every(
                                                (v: NBTSchemas.NBTSchemaTypes.PlayerClient): boolean => Object.keys(v.value).length === 1
                                            ) && <span style={{ color: "red" }}>Empty client data</span>}
                                            {meta.clientValues.some(
                                                (v: NBTSchemas.NBTSchemaTypes.PlayerClient): boolean => typeof v.value.MsaId?.value === "string"
                                            ) &&
                                                ((): JSX.Element => {
                                                    const values: string[] = [
                                                        ...new Set(
                                                            meta.clientValues
                                                                .map((v: NBTSchemas.NBTSchemaTypes.PlayerClient): string | undefined => v.value.MsaId?.value)
                                                                .filter((v: string | undefined): v is string => typeof v === "string")
                                                        ),
                                                    ];
                                                    if (values.length === 1) {
                                                        return (
                                                            <MenuItem
                                                                title="Copy player Microsoft account ID to clipboard"
                                                                onClick={(): void => {
                                                                    clipboard.writeText(values[0]!);
                                                                }}
                                                            >
                                                                Microsoft account ID: {values[0]}
                                                            </MenuItem>
                                                        );
                                                    }
                                                    return (
                                                        <MenuItem
                                                            title="Copy player Microsoft account IDs to clipboard"
                                                            onClick={(): void => {
                                                                clipboard.writeText(JSON.stringify(values));
                                                            }}
                                                        >
                                                            Microsoft account IDs: {values.join(", ")}
                                                        </MenuItem>
                                                    );
                                                })()}
                                            {meta.clientValues.some(
                                                (v: NBTSchemas.NBTSchemaTypes.PlayerClient): boolean => typeof v.value.PlatformOfflineId?.value === "string"
                                            ) &&
                                                ((): JSX.Element => {
                                                    const values: string[] = [
                                                        ...new Set(
                                                            meta.clientValues
                                                                .map(
                                                                    (v: NBTSchemas.NBTSchemaTypes.PlayerClient): string | undefined =>
                                                                        v.value.PlatformOfflineId?.value
                                                                )
                                                                .filter((v: string | undefined): v is string => typeof v === "string")
                                                        ),
                                                    ];
                                                    if (values.length === 1) {
                                                        return (
                                                            <MenuItem
                                                                title="Copy player platform offline ID to clipboard"
                                                                onClick={(): void => {
                                                                    clipboard.writeText(values[0]!);
                                                                }}
                                                            >
                                                                Platform offline ID: {values[0]}
                                                            </MenuItem>
                                                        );
                                                    }
                                                    return (
                                                        <MenuItem
                                                            title="Copy player platform offline IDs to clipboard"
                                                            onClick={(): void => {
                                                                clipboard.writeText(JSON.stringify(values));
                                                            }}
                                                        >
                                                            Platform offline IDs: {values.join(", ")}
                                                        </MenuItem>
                                                    );
                                                })()}
                                            {meta.clientValues.some(
                                                (v: NBTSchemas.NBTSchemaTypes.PlayerClient): boolean => typeof v.value.PlatformOnlineId?.value === "string"
                                            ) &&
                                                ((): JSX.Element => {
                                                    const values: string[] = [
                                                        ...new Set(
                                                            meta.clientValues
                                                                .map(
                                                                    (v: NBTSchemas.NBTSchemaTypes.PlayerClient): string | undefined =>
                                                                        v.value.PlatformOnlineId?.value
                                                                )
                                                                .filter((v: string | undefined): v is string => typeof v === "string")
                                                        ),
                                                    ];
                                                    if (values.length === 1) {
                                                        return (
                                                            <MenuItem
                                                                title="Copy player platform online ID to clipboard"
                                                                onClick={(): void => {
                                                                    clipboard.writeText(values[0]!);
                                                                }}
                                                            >
                                                                Platform online ID: {values[0]}
                                                            </MenuItem>
                                                        );
                                                    }
                                                    return (
                                                        <MenuItem
                                                            title="Copy player platform online IDs to clipboard"
                                                            onClick={(): void => {
                                                                clipboard.writeText(JSON.stringify(values));
                                                            }}
                                                        >
                                                            Platform online IDs: {values.join(", ")}
                                                        </MenuItem>
                                                    );
                                                })()}
                                            {meta.clientValues.some(
                                                (v: NBTSchemas.NBTSchemaTypes.PlayerClient): boolean => typeof v.value.NeteaseUUID?.value === "string"
                                            ) &&
                                                ((): JSX.Element => {
                                                    const values: string[] = [
                                                        ...new Set(
                                                            meta.clientValues
                                                                .map(
                                                                    (v: NBTSchemas.NBTSchemaTypes.PlayerClient): string | undefined =>
                                                                        v.value.NeteaseUUID?.value
                                                                )
                                                                .filter((v: string | undefined): v is string => typeof v === "string")
                                                        ),
                                                    ];
                                                    if (values.length === 1) {
                                                        return (
                                                            <MenuItem
                                                                title="Copy player Netease UUID to clipboard"
                                                                onClick={(): void => {
                                                                    clipboard.writeText(values[0]!);
                                                                }}
                                                            >
                                                                Netease UUID: {values[0]}
                                                            </MenuItem>
                                                        );
                                                    }
                                                    return (
                                                        <MenuItem
                                                            title="Copy player Netease UUIDs to clipboard"
                                                            onClick={(): void => {
                                                                clipboard.writeText(JSON.stringify(values));
                                                            }}
                                                        >
                                                            Netease UUIDs: {values.join(", ")}
                                                        </MenuItem>
                                                    );
                                                })()}
                                            {meta.clientValues.some(
                                                (v: NBTSchemas.NBTSchemaTypes.PlayerClient): boolean => typeof v.value.SelfSignedId?.value === "string"
                                            ) &&
                                                ((): JSX.Element => {
                                                    const values: string[] = [
                                                        ...new Set(
                                                            meta.clientValues
                                                                .map(
                                                                    (v: NBTSchemas.NBTSchemaTypes.PlayerClient): string | undefined =>
                                                                        v.value.SelfSignedId?.value
                                                                )
                                                                .filter((v: string | undefined): v is string => typeof v === "string")
                                                        ),
                                                    ];
                                                    if (values.length === 1) {
                                                        return (
                                                            <MenuItem
                                                                title="Copy player self-signed ID to clipboard"
                                                                onClick={(): void => {
                                                                    clipboard.writeText(values[0]!);
                                                                }}
                                                            >
                                                                Self-signed ID: {values[0]}
                                                            </MenuItem>
                                                        );
                                                    }
                                                    return (
                                                        <MenuItem
                                                            title="Copy player self-signed IDs to clipboard"
                                                            onClick={(): void => {
                                                                clipboard.writeText(JSON.stringify(values));
                                                            }}
                                                        >
                                                            Self-signed IDs: {values.join(", ")}
                                                        </MenuItem>
                                                    );
                                                })()}
                                        </>
                                    )} */}

                                    {/* <MenuDivider /> */}

                                    {/* IDEA: Add a delete player button (implement the client key detection first). */}

                                    <ItemNavigation />
                                </ControlledMenu>
                            );
                        case "LegacyPlayer":
                            return (
                                <ControlledMenu
                                    anchorPoint={worldEditor2DMapOverlayImageContextMenu_anchorPoint}
                                    state={worldEditor2DMapOverlayImageContextMenu_isOpen ? "open" : "closed"}
                                    direction="right"
                                    onClose={(): void => void worldEditor2DMapOverlayImageContextMenu_setOpen(false)}
                                >
                                    <MenuHeader>
                                        Player<span style={{ textTransform: "none" }}> (Legacy)</span>
                                    </MenuHeader>
                                    {meta.newerDataAvailableForPlayer && (
                                        <MenuItem inert>
                                            <span style={{ color: "color-mix(in lab, var(--text-color) 35%, rgba(255, 128, 0, 1))" }}>
                                                Newer data is available for this player
                                            </span>
                                        </MenuItem>
                                    )}
                                    {typeof meta.name === "string" && (
                                        <MenuItem
                                            title="Copy player name to clipboard"
                                            onClick={(): void => {
                                                if (typeof meta.name !== "string") throw new Error("meta.name is not a string.");
                                                clipboard.writeText(meta.name);
                                            }}
                                        >
                                            {meta.name}
                                        </MenuItem>
                                    )}
                                    <MenuItem
                                        title="Copy player UUID to clipboard"
                                        onClick={(): void => {
                                            if (meta.serverValue.value.UniqueID?.type !== "long") {
                                                // TEMP
                                                throw new Error("meta.serverValue.value.UniqueID is not a long.");
                                            }
                                            clipboard.writeText(String(toLong(meta.serverValue.value.UniqueID.value)));
                                        }}
                                    >
                                        UUID:{" "}
                                        {meta.serverValue.value.UniqueID?.type === "long" ?
                                            toLong(meta.serverValue.value.UniqueID.value)
                                        :   <span style={{ color: "red" }}>N/A</span>}
                                    </MenuItem>
                                    <MenuDivider />
                                    <MenuItem
                                        title="Copy location to clipboard"
                                        onClick={(): void => {
                                            if (meta.serverValue.value.Pos?.type !== "list" || meta.serverValue.value.Pos.value.type !== "float") return;
                                            clipboard.writeText(
                                                `${JSONB.stringify((meta.serverValue.value.Pos.value.value as number[]) /* TEMP */[0] ?? NaN).replace(
                                                    /(?<=^-?\d+)$/,
                                                    ".0"
                                                )} ${JSONB.stringify((meta.serverValue.value.Pos.value.value as number[]) /* TEMP */[1] ?? NaN).replace(
                                                    /(?<=^-?\d+)$/,
                                                    ".0"
                                                )} ${JSONB.stringify((meta.serverValue.value.Pos.value.value as number[]) /* TEMP */[2] ?? NaN).replace(
                                                    /(?<=^-?\d+)$/,
                                                    ".0"
                                                )}`
                                            );
                                        }}
                                    >
                                        {meta.serverValue.value.Pos?.type !== "list" || meta.serverValue.value.Pos.value.type !== "float" ?
                                            "X: N/A Y: N/A Z: N/A"
                                        :   <>
                                                X: {formatter.format((meta.serverValue.value.Pos.value.value as number[]) /* TEMP */[0] ?? NaN)} Y:{" "}
                                                {formatter.format((meta.serverValue.value.Pos.value.value as number[]) /* TEMP */[1] ?? NaN)} Z:{" "}
                                                {formatter.format((meta.serverValue.value.Pos.value.value as number[]) /* TEMP */[2] ?? NaN)}
                                            </>
                                        }
                                        {/* <img
                        src="resource://images/ui/glyphs/Copy_16x.png"
                        style={{ width: "16px", imageRendering: "pixelated", marginLeft: 2 }}
                        aria-hidden="true"
                    /> */}
                                    </MenuItem>
                                    {/* IDEA: Add two copy TP command buttons, one that is a regular TP command to the coordinates (and rotation), and another that is the same as the previous one except it also uses /execute to teleport you to the correct dimension as well. */}
                                    {/* IDEA: Add player name tag (not name, name tag). */}
                                    {/* TODO: Add a chunk indices button. */}
                                    {/* TODO: Add permissions, game mode, permission level, player permission level, and spawn point. */}
                                    {/* TODO: Add more fields here. */}
                                    <MenuDivider />
                                    <MenuItem
                                        title="Opens the LevelDB entry for this player."
                                        onClick={(): void => {
                                            props.tab.openTab({
                                                contentType: "Player", // FIXME: Fix this once the LegacyPlayer content type is added.
                                                icon: "auto",
                                                name: getKeyDisplayName(meta.serverKey),
                                                parentTab: props.tab,
                                                target: {
                                                    type: "LevelDBEntry",
                                                    key: meta.serverKey,
                                                },
                                            });
                                        }}
                                    >
                                        {/* IDEA: Maybe make this a submenu which shows both the server key and the client keys, or add a separate dedicated submenu for opening client keys. */}
                                        Open LevelDB entry
                                    </MenuItem>

                                    {/* TODO: See if LegacyPlayer keys had corresponding ClientPlayer keys. */}
                                    {/* {meta.clientValues?.length && (
                                        <>
                                            <MenuDivider />
                                            <MenuHeader>Client ({meta.clientValues.length})</MenuHeader>
                                            {meta.clientValues.every(
                                                (v: NBTSchemas.NBTSchemaTypes.PlayerClient): boolean => Object.keys(v.value).length === 1
                                            ) && <span style={{ color: "red" }}>Empty client data</span>}
                                            {meta.clientValues.some(
                                                (v: NBTSchemas.NBTSchemaTypes.PlayerClient): boolean => typeof v.value.MsaId?.value === "string"
                                            ) &&
                                                ((): JSX.Element => {
                                                    const values: string[] = [
                                                        ...new Set(
                                                            meta.clientValues
                                                                .map((v: NBTSchemas.NBTSchemaTypes.PlayerClient): string | undefined => v.value.MsaId?.value)
                                                                .filter((v: string | undefined): v is string => typeof v === "string")
                                                        ),
                                                    ];
                                                    if (values.length === 1) {
                                                        return (
                                                            <MenuItem
                                                                title="Copy player Microsoft account ID to clipboard"
                                                                onClick={(): void => {
                                                                    clipboard.writeText(values[0]!);
                                                                }}
                                                            >
                                                                Microsoft account ID: {values[0]}
                                                            </MenuItem>
                                                        );
                                                    }
                                                    return (
                                                        <MenuItem
                                                            title="Copy player Microsoft account IDs to clipboard"
                                                            onClick={(): void => {
                                                                clipboard.writeText(JSON.stringify(values));
                                                            }}
                                                        >
                                                            Microsoft account IDs: {values.join(", ")}
                                                        </MenuItem>
                                                    );
                                                })()}
                                            {meta.clientValues.some(
                                                (v: NBTSchemas.NBTSchemaTypes.PlayerClient): boolean => typeof v.value.PlatformOfflineId?.value === "string"
                                            ) &&
                                                ((): JSX.Element => {
                                                    const values: string[] = [
                                                        ...new Set(
                                                            meta.clientValues
                                                                .map(
                                                                    (v: NBTSchemas.NBTSchemaTypes.PlayerClient): string | undefined =>
                                                                        v.value.PlatformOfflineId?.value
                                                                )
                                                                .filter((v: string | undefined): v is string => typeof v === "string")
                                                        ),
                                                    ];
                                                    if (values.length === 1) {
                                                        return (
                                                            <MenuItem
                                                                title="Copy player platform offline ID to clipboard"
                                                                onClick={(): void => {
                                                                    clipboard.writeText(values[0]!);
                                                                }}
                                                            >
                                                                Platform offline ID: {values[0]}
                                                            </MenuItem>
                                                        );
                                                    }
                                                    return (
                                                        <MenuItem
                                                            title="Copy player platform offline IDs to clipboard"
                                                            onClick={(): void => {
                                                                clipboard.writeText(JSON.stringify(values));
                                                            }}
                                                        >
                                                            Platform offline IDs: {values.join(", ")}
                                                        </MenuItem>
                                                    );
                                                })()}
                                            {meta.clientValues.some(
                                                (v: NBTSchemas.NBTSchemaTypes.PlayerClient): boolean => typeof v.value.PlatformOnlineId?.value === "string"
                                            ) &&
                                                ((): JSX.Element => {
                                                    const values: string[] = [
                                                        ...new Set(
                                                            meta.clientValues
                                                                .map(
                                                                    (v: NBTSchemas.NBTSchemaTypes.PlayerClient): string | undefined =>
                                                                        v.value.PlatformOnlineId?.value
                                                                )
                                                                .filter((v: string | undefined): v is string => typeof v === "string")
                                                        ),
                                                    ];
                                                    if (values.length === 1) {
                                                        return (
                                                            <MenuItem
                                                                title="Copy player platform online ID to clipboard"
                                                                onClick={(): void => {
                                                                    clipboard.writeText(values[0]!);
                                                                }}
                                                            >
                                                                Platform online ID: {values[0]}
                                                            </MenuItem>
                                                        );
                                                    }
                                                    return (
                                                        <MenuItem
                                                            title="Copy player platform online IDs to clipboard"
                                                            onClick={(): void => {
                                                                clipboard.writeText(JSON.stringify(values));
                                                            }}
                                                        >
                                                            Platform online IDs: {values.join(", ")}
                                                        </MenuItem>
                                                    );
                                                })()}
                                            {meta.clientValues.some(
                                                (v: NBTSchemas.NBTSchemaTypes.PlayerClient): boolean => typeof v.value.NeteaseUUID?.value === "string"
                                            ) &&
                                                ((): JSX.Element => {
                                                    const values: string[] = [
                                                        ...new Set(
                                                            meta.clientValues
                                                                .map(
                                                                    (v: NBTSchemas.NBTSchemaTypes.PlayerClient): string | undefined =>
                                                                        v.value.NeteaseUUID?.value
                                                                )
                                                                .filter((v: string | undefined): v is string => typeof v === "string")
                                                        ),
                                                    ];
                                                    if (values.length === 1) {
                                                        return (
                                                            <MenuItem
                                                                title="Copy player Netease UUID to clipboard"
                                                                onClick={(): void => {
                                                                    clipboard.writeText(values[0]!);
                                                                }}
                                                            >
                                                                Netease UUID: {values[0]}
                                                            </MenuItem>
                                                        );
                                                    }
                                                    return (
                                                        <MenuItem
                                                            title="Copy player Netease UUIDs to clipboard"
                                                            onClick={(): void => {
                                                                clipboard.writeText(JSON.stringify(values));
                                                            }}
                                                        >
                                                            Netease UUIDs: {values.join(", ")}
                                                        </MenuItem>
                                                    );
                                                })()}
                                            {meta.clientValues.some(
                                                (v: NBTSchemas.NBTSchemaTypes.PlayerClient): boolean => typeof v.value.SelfSignedId?.value === "string"
                                            ) &&
                                                ((): JSX.Element => {
                                                    const values: string[] = [
                                                        ...new Set(
                                                            meta.clientValues
                                                                .map(
                                                                    (v: NBTSchemas.NBTSchemaTypes.PlayerClient): string | undefined =>
                                                                        v.value.SelfSignedId?.value
                                                                )
                                                                .filter((v: string | undefined): v is string => typeof v === "string")
                                                        ),
                                                    ];
                                                    if (values.length === 1) {
                                                        return (
                                                            <MenuItem
                                                                title="Copy player self-signed ID to clipboard"
                                                                onClick={(): void => {
                                                                    clipboard.writeText(values[0]!);
                                                                }}
                                                            >
                                                                Self-signed ID: {values[0]}
                                                            </MenuItem>
                                                        );
                                                    }
                                                    return (
                                                        <MenuItem
                                                            title="Copy player self-signed IDs to clipboard"
                                                            onClick={(): void => {
                                                                clipboard.writeText(JSON.stringify(values));
                                                            }}
                                                        >
                                                            Self-signed IDs: {values.join(", ")}
                                                        </MenuItem>
                                                    );
                                                })()}
                                        </>
                                    )} */}

                                    {/* <MenuDivider /> */}

                                    {/* IDEA: Add a delete player button (implement the client key detection first). */}

                                    <ItemNavigation />
                                </ControlledMenu>
                            );
                        case "PlayerServer":
                            return (
                                <ControlledMenu
                                    anchorPoint={worldEditor2DMapOverlayImageContextMenu_anchorPoint}
                                    state={worldEditor2DMapOverlayImageContextMenu_isOpen ? "open" : "closed"}
                                    direction="right"
                                    onClose={(): void => void worldEditor2DMapOverlayImageContextMenu_setOpen(false)}
                                >
                                    <MenuHeader>
                                        Player{meta.specialPlayerKeyType && <span style={{ textTransform: "none" }}>{` (${meta.specialPlayerKeyType})`}</span>}
                                    </MenuHeader>
                                    {meta.newerDataAvailableForPlayer && (
                                        <MenuItem inert>
                                            <span style={{ color: "color-mix(in lab, var(--text-color) 35%, rgba(255, 128, 0, 1))" }}>
                                                Newer data is available for this player
                                            </span>
                                        </MenuItem>
                                    )}
                                    {typeof meta.name === "string" && (
                                        <MenuItem
                                            title="Copy player name to clipboard"
                                            onClick={(): void => {
                                                if (typeof meta.name !== "string") throw new Error("meta.name is not a string.");
                                                clipboard.writeText(meta.name);
                                            }}
                                        >
                                            {meta.name}
                                        </MenuItem>
                                    )}
                                    <MenuItem
                                        title="Copy player UUID to clipboard"
                                        onClick={(): void => {
                                            clipboard.writeText(String(toLong(meta.serverValue.value.UniqueID.value)));
                                        }}
                                    >
                                        UUID:{" "}
                                        {meta.serverValue.value.UniqueID?.type === "long" ?
                                            toLong(meta.serverValue.value.UniqueID.value)
                                        :   <span style={{ color: "red" }}>N/A</span>}
                                    </MenuItem>
                                    <MenuDivider />
                                    <MenuItem
                                        title="Copy location to clipboard"
                                        onClick={(): void => {
                                            if (meta.serverValue.value.Pos?.type !== "list" || meta.serverValue.value.Pos.value.type !== "float") return;
                                            clipboard.writeText(
                                                `${JSONB.stringify(meta.serverValue.value.Pos.value.value[0] ?? NaN).replace(
                                                    /(?<=^-?\d+)$/,
                                                    ".0"
                                                )} ${JSONB.stringify(meta.serverValue.value.Pos.value.value[1] ?? NaN).replace(
                                                    /(?<=^-?\d+)$/,
                                                    ".0"
                                                )} ${JSONB.stringify(meta.serverValue.value.Pos.value.value[2] ?? NaN).replace(/(?<=^-?\d+)$/, ".0")}`
                                            );
                                        }}
                                    >
                                        {meta.serverValue.value.Pos?.type !== "list" || meta.serverValue.value.Pos.value.type !== "float" ?
                                            "X: N/A Y: N/A Z: N/A"
                                        :   <>
                                                X: {formatter.format(meta.serverValue.value.Pos.value.value[0] ?? NaN)} Y:{" "}
                                                {formatter.format(meta.serverValue.value.Pos.value.value[1] ?? NaN)} Z:{" "}
                                                {formatter.format(meta.serverValue.value.Pos.value.value[2] ?? NaN)}
                                            </>
                                        }
                                        {/* <img
                        src="resource://images/ui/glyphs/Copy_16x.png"
                        style={{ width: "16px", imageRendering: "pixelated", marginLeft: 2 }}
                        aria-hidden="true"
                    /> */}
                                    </MenuItem>
                                    {/* IDEA: Add two copy TP command buttons, one that is a regular TP command to the coordinates (and rotation), and another that is the same as the previous one except it also uses /execute to teleport you to the correct dimension as well. */}
                                    {/* IDEA: Add player name tag (not name, name tag). */}
                                    {/* TODO: Add a chunk indices button. */}
                                    {/* TODO: Add permissions, game mode, permission level, player permission level, and spawn point. */}
                                    {/* TODO: Add more fields here. */}
                                    <MenuDivider />
                                    <MenuItem
                                        title="Opens the LevelDB entry for this player."
                                        onClick={(): void => {
                                            props.tab.openTab({
                                                contentType: "Player",
                                                icon: "auto",
                                                name: getKeyDisplayName(meta.serverKey),
                                                parentTab: props.tab,
                                                target: {
                                                    type: "LevelDBEntry",
                                                    key: meta.serverKey,
                                                },
                                            });
                                        }}
                                    >
                                        {/* IDEA: Maybe make this a submenu which shows both the server key and the client keys, or add a separate dedicated submenu for opening client keys. */}
                                        Open LevelDB entry
                                    </MenuItem>

                                    {meta.clientValues?.length && (
                                        <>
                                            <MenuDivider />
                                            <MenuHeader>Client ({meta.clientValues.length})</MenuHeader>
                                            {meta.clientValues.every(
                                                (v: NBTSchemas.NBTSchemaTypes.PlayerClient): boolean => Object.keys(v.value).length === 1
                                            ) && <span style={{ color: "red" }}>Empty client data</span>}
                                            {meta.clientValues.some(
                                                (v: NBTSchemas.NBTSchemaTypes.PlayerClient): boolean => typeof v.value.MsaId?.value === "string"
                                            ) &&
                                                ((): JSX.Element => {
                                                    const values: string[] = [
                                                        ...new Set(
                                                            meta.clientValues
                                                                .map((v: NBTSchemas.NBTSchemaTypes.PlayerClient): string | undefined => v.value.MsaId?.value)
                                                                .filter((v: string | undefined): v is string => typeof v === "string")
                                                        ),
                                                    ];
                                                    if (values.length === 1) {
                                                        return (
                                                            <MenuItem
                                                                title="Copy player Microsoft account ID to clipboard"
                                                                onClick={(): void => {
                                                                    clipboard.writeText(values[0]!);
                                                                }}
                                                            >
                                                                Microsoft account ID: {values[0]}
                                                            </MenuItem>
                                                        );
                                                    }
                                                    return (
                                                        <MenuItem
                                                            title="Copy player Microsoft account IDs to clipboard"
                                                            onClick={(): void => {
                                                                clipboard.writeText(JSON.stringify(values));
                                                            }}
                                                        >
                                                            Microsoft account IDs: {values.join(", ")}
                                                        </MenuItem>
                                                    );
                                                })()}
                                            {meta.clientValues.some(
                                                (v: NBTSchemas.NBTSchemaTypes.PlayerClient): boolean => typeof v.value.PlatformOfflineId?.value === "string"
                                            ) &&
                                                ((): JSX.Element => {
                                                    const values: string[] = [
                                                        ...new Set(
                                                            meta.clientValues
                                                                .map(
                                                                    (v: NBTSchemas.NBTSchemaTypes.PlayerClient): string | undefined =>
                                                                        v.value.PlatformOfflineId?.value
                                                                )
                                                                .filter((v: string | undefined): v is string => typeof v === "string")
                                                        ),
                                                    ];
                                                    if (values.length === 1) {
                                                        return (
                                                            <MenuItem
                                                                title="Copy player platform offline ID to clipboard"
                                                                onClick={(): void => {
                                                                    clipboard.writeText(values[0]!);
                                                                }}
                                                            >
                                                                Platform offline ID: {values[0]}
                                                            </MenuItem>
                                                        );
                                                    }
                                                    return (
                                                        <MenuItem
                                                            title="Copy player platform offline IDs to clipboard"
                                                            onClick={(): void => {
                                                                clipboard.writeText(JSON.stringify(values));
                                                            }}
                                                        >
                                                            Platform offline IDs: {values.join(", ")}
                                                        </MenuItem>
                                                    );
                                                })()}
                                            {meta.clientValues.some(
                                                (v: NBTSchemas.NBTSchemaTypes.PlayerClient): boolean => typeof v.value.PlatformOnlineId?.value === "string"
                                            ) &&
                                                ((): JSX.Element => {
                                                    const values: string[] = [
                                                        ...new Set(
                                                            meta.clientValues
                                                                .map(
                                                                    (v: NBTSchemas.NBTSchemaTypes.PlayerClient): string | undefined =>
                                                                        v.value.PlatformOnlineId?.value
                                                                )
                                                                .filter((v: string | undefined): v is string => typeof v === "string")
                                                        ),
                                                    ];
                                                    if (values.length === 1) {
                                                        return (
                                                            <MenuItem
                                                                title="Copy player platform online ID to clipboard"
                                                                onClick={(): void => {
                                                                    clipboard.writeText(values[0]!);
                                                                }}
                                                            >
                                                                Platform online ID: {values[0]}
                                                            </MenuItem>
                                                        );
                                                    }
                                                    return (
                                                        <MenuItem
                                                            title="Copy player platform online IDs to clipboard"
                                                            onClick={(): void => {
                                                                clipboard.writeText(JSON.stringify(values));
                                                            }}
                                                        >
                                                            Platform online IDs: {values.join(", ")}
                                                        </MenuItem>
                                                    );
                                                })()}
                                            {meta.clientValues.some(
                                                (v: NBTSchemas.NBTSchemaTypes.PlayerClient): boolean => typeof v.value.NeteaseUUID?.value === "string"
                                            ) &&
                                                ((): JSX.Element => {
                                                    const values: string[] = [
                                                        ...new Set(
                                                            meta.clientValues
                                                                .map(
                                                                    (v: NBTSchemas.NBTSchemaTypes.PlayerClient): string | undefined =>
                                                                        v.value.NeteaseUUID?.value
                                                                )
                                                                .filter((v: string | undefined): v is string => typeof v === "string")
                                                        ),
                                                    ];
                                                    if (values.length === 1) {
                                                        return (
                                                            <MenuItem
                                                                title="Copy player Netease UUID to clipboard"
                                                                onClick={(): void => {
                                                                    clipboard.writeText(values[0]!);
                                                                }}
                                                            >
                                                                Netease UUID: {values[0]}
                                                            </MenuItem>
                                                        );
                                                    }
                                                    return (
                                                        <MenuItem
                                                            title="Copy player Netease UUIDs to clipboard"
                                                            onClick={(): void => {
                                                                clipboard.writeText(JSON.stringify(values));
                                                            }}
                                                        >
                                                            Netease UUIDs: {values.join(", ")}
                                                        </MenuItem>
                                                    );
                                                })()}
                                            {meta.clientValues.some(
                                                (v: NBTSchemas.NBTSchemaTypes.PlayerClient): boolean => typeof v.value.SelfSignedId?.value === "string"
                                            ) &&
                                                ((): JSX.Element => {
                                                    const values: string[] = [
                                                        ...new Set(
                                                            meta.clientValues
                                                                .map(
                                                                    (v: NBTSchemas.NBTSchemaTypes.PlayerClient): string | undefined =>
                                                                        v.value.SelfSignedId?.value
                                                                )
                                                                .filter((v: string | undefined): v is string => typeof v === "string")
                                                        ),
                                                    ];
                                                    if (values.length === 1) {
                                                        return (
                                                            <MenuItem
                                                                title="Copy player self-signed ID to clipboard"
                                                                onClick={(): void => {
                                                                    clipboard.writeText(values[0]!);
                                                                }}
                                                            >
                                                                Self-signed ID: {values[0]}
                                                            </MenuItem>
                                                        );
                                                    }
                                                    return (
                                                        <MenuItem
                                                            title="Copy player self-signed IDs to clipboard"
                                                            onClick={(): void => {
                                                                clipboard.writeText(JSON.stringify(values));
                                                            }}
                                                        >
                                                            Self-signed IDs: {values.join(", ")}
                                                        </MenuItem>
                                                    );
                                                })()}
                                        </>
                                    )}

                                    {/* <MenuDivider /> */}

                                    {/* IDEA: Add a delete player button. */}

                                    <ItemNavigation />
                                </ControlledMenu>
                            );
                        default:
                            return (
                                <ControlledMenu
                                    anchorPoint={worldEditor2DMapOverlayImageContextMenu_anchorPoint}
                                    state={worldEditor2DMapOverlayImageContextMenu_isOpen ? "open" : "closed"}
                                    direction="right"
                                    onClose={(): void => void worldEditor2DMapOverlayImageContextMenu_setOpen(false)}
                                >
                                    <MenuItem disabled>ERROR: Missing handler for player item type: {(meta as { playerType: string }).playerType}</MenuItem>

                                    <ItemNavigation />
                                </ControlledMenu>
                            );
                    }
                case "entity":
                default: {
                    function isIntegrationOverlayItem(value: WorldEditor2DMapImageItem["meta"]): value is WorldEditor2DIntegrationMapImageItem["meta"] {
                        return typeof meta.type === "string" && meta.type.startsWith("integration_") && meta.type.includes(":");
                    }
                    if (isIntegrationOverlayItem(meta)) {
                        return (
                            <ControlledMenu
                                anchorPoint={worldEditor2DMapOverlayImageContextMenu_anchorPoint}
                                state={worldEditor2DMapOverlayImageContextMenu_isOpen ? "open" : "closed"}
                                direction="right"
                                onClose={(): void => void worldEditor2DMapOverlayImageContextMenu_setOpen(false)}
                            >
                                <meta.overlay.contextMenuContents meta={meta} />

                                <ItemNavigation />
                            </ControlledMenu>
                        );
                    }
                    return (
                        <ControlledMenu
                            anchorPoint={worldEditor2DMapOverlayImageContextMenu_anchorPoint}
                            state={worldEditor2DMapOverlayImageContextMenu_isOpen ? "open" : "closed"}
                            direction="right"
                            onClose={(): void => void worldEditor2DMapOverlayImageContextMenu_setOpen(false)}
                        >
                            <MenuItem disabled>ERROR: Missing handler for item type: {meta.type}</MenuItem>

                            <ItemNavigation />
                        </ControlledMenu>
                    );
                }
            }
        }

        return <MenuForItem metaItem={currentMetaItem} />;
    }
    void cullCachedOutOfBoundsImageBitmaps;
    void drawCachedChunks;
    void drawCachedChunks_v2;
    void drawCachedChunks_v3;
    void loadChunkImageBitmapsInBounds;
    void rerenderMap; // TEMP
    const hoverInfoRef: RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
    function Contents(): JSX.Element {
        const engine: EngineHandle = useCanvasTileEngine();
        const [forceRerenderLastValue, triggerForceRerender] = useState(false);
        // TODO (Important): Add a config option to set whether the minimum scale should be adjusted based on the device pixel ratio.
        function calculateMinScale(): number {
            return devicePixelRatio > 1 ?
                    config.views.world.modeSettings["2D"].minMapScale / devicePixelRatio
                :   config.views.world.modeSettings["2D"].minMapScale;
        }
        // TODO (Important): Add a config option to set whether the maximum scale should be adjusted based on the device pixel ratio.
        function calculateMaxScale(): number {
            return devicePixelRatio < 1 ?
                    config.views.world.modeSettings["2D"].maxMapScale / devicePixelRatio
                :   config.views.world.modeSettings["2D"].maxMapScale;
        }
        function rerenderContents(): void {
            triggerForceRerender(!forceRerenderLastValue);
        }
        engineRef.current = engine;
        contentsInteractionRef.current = { rerenderContents };

        let portalsRendered: boolean = false;
        let playersRendered: boolean = false;
        let integrationOverlayRenderState: Map<IntegrationWorldEditor2DOverlay, boolean> | boolean = false;

        function onMapContentsReset(): void {
            mapReset = false;
            const scale: number = engine.getScale();
            const successfullyRerenderedPortals: boolean = renderPortalsOnMap(scale, !props.dataStorageObject.worldEditor2D.dataOverlays.portals);
            if (successfullyRerenderedPortals) portalsRendered = props.dataStorageObject.worldEditor2D.dataOverlays.portals;
            else portalsRendered = !props.dataStorageObject.worldEditor2D.dataOverlays.portals;
            const successfullyRerenderedPlayers: boolean = renderPlayersOnMap(scale, !props.dataStorageObject.worldEditor2D.dataOverlays.players);
            if (successfullyRerenderedPlayers) playersRendered = props.dataStorageObject.worldEditor2D.dataOverlays.players;
            else playersRendered = !props.dataStorageObject.worldEditor2D.dataOverlays.players;
            // REVIEW: See if this null should be swapped out for a false.
            integrationOverlayRenderState = renderIntegrationOverlaysOnMap(scale, null, props.dataStorageObject.worldEditor2D.dataOverlays.integrationOverlays);
        }

        let minScale: number = calculateMinScale();
        let maxScale: number = calculateMaxScale();
        let lastDevicePixelRatio: number = devicePixelRatio;

        let lastCtx: CanvasRenderingContext2D | undefined;

        return (
            <div
                style={{ display: "flex", height: "-webkit-fill-available", justifyContent: "center", flexDirection: "column" }}
                ref={mergeRefs(containerRef, props.containerRef)}
            >
                <div style={{ position: "relative", top: 0, left: 0, height: "0", zIndex: 1 }}>
                    <div
                        style={{
                            position: "absolute",
                            top: 0,
                            left: 0,
                            /* width: "100%", height: "100%", */
                            color: "white",
                            backgroundColor: "rgba(0, 0, 0, 0.5)",
                            whiteSpace: "pre-wrap",
                        }}
                        ref={hoverInfoRef}
                    ></div>
                </div>
                <VisibleOverlaysContextMenu interactionRef={visibleOverlaysContextMenuInteractionRef} />
                <SettingsContextMenu interactionRef={settingsContextMenuInteractionRef} />
                <LayerContextMenu interactionRef={layerContextMenuInteractionRef} />
                <DimensionSwitcherContextMenu interactionRef={dimensionSwitcherContextMenuInteractionRef} />
                <ChunkContextMenu interactionRef={chunkContextMenuInteractionRef} />
                <MapOverlayImageContextMenu interactionRef={mapOverlayImageContextMenuInteractionRef} />
                {/* <ControlledMenu
                anchorPoint={worldEditor2DCanvasContextMenu_anchorPoint}
                state={worldEditor2DCanvasContextMenu_isOpen ? "open" : "closed"}
                direction="right"
                onClose={(): void => void worldEditor2DCanvasContextMenu_setOpen(false)}
            >
                <MenuItem
                    onClick={async (): Promise<void> => {
                        const result: SaveDialogReturnValue = await dialog.showSaveDialog({
                            buttonLabel: "Save",
                            defaultPath: path.join(app.getPath("downloads"), `map_${toLong(data.value.mapId.value)}.png`),
                            properties: ["showHiddenFiles", "showOverwriteConfirmation", "treatPackageAsDirectory"],
                            title: "Save Map Image",
                            message: "Select a location to save the map image.",
                            filters: [
                                { name: "PNG (Recommended)", extensions: ["png"] },
                                { name: "JPEG", extensions: ["jpg", "jpeg"] },
                                { name: "WEBP", extensions: ["webp"] },
                            ],
                        });
                        if (result.canceled) return;
                        const mimeType: string | false = mime.lookup(result.filePath);
                        if (!mimeType)
                            return void dialog.showErrorBox("Unsupported Image Type", `Unsupported image type: ${mimeType || path.extname(result.filePath)}`);
                        const image: Blob | null = await new Promise((resolve: BlobCallback): void => canvasRef.current!.toBlob(resolve, mimeType));
                        if (!image) return void dialog.showErrorBox("Failed to Save Image", "An error occurred while saving the image.");
                        if (image.type !== mimeType) return void dialog.showErrorBox("Unsupported Image Type", `Unsupported image type: ${mimeType}`);
                        writeFile(result.filePath, Buffer.from(await image.arrayBuffer()));
                    }}
                >
                    Save Image
                </MenuItem>
                {!props.readonly && (
                    <MenuItem
                        onClick={async (): Promise<void> => {
                            const result: string[] | undefined = dialog.showOpenDialogSync({
                                buttonLabel: "Replace",
                                // TODO: Add support for other image types.
                                filters: [{ name: "Image", extensions: ["png", "jpg", "jpeg", "webp"] }],
                                properties: ["openFile", "treatPackageAsDirectory", "showHiddenFiles"],
                                message: "Select an image to replace this map.",
                                title: "Replace Map Image",
                            });
                            if (!result || !result[0]) return;
                            const image: string = `data:${mime.lookup(result[0].split(".").at(-1)!)};base64,${readFileSync(result[0], "base64")}`;
                            const imageElement = new Image();
                            imageElement.src = image;
                            await new Promise((resolve): void => void (imageElement.onload = resolve));
                            const context: CanvasRenderingContext2D = canvasRef.current!.getContext("2d")!;
                            context.drawImage(imageElement, 0, 0, 128, 128);
                            // TODO: Make this convert the bytes from unsigned bytes to signed bytes.
                            data.value.colors.value = Array.from(context.getImageData(0, 0, 128, 128).data).map((value: number): number => (value << 24) >> 24);
                            markTabAsModified();
                            updateMap();
                        }}
                    >
                        Replace Image
                    </MenuItem>
                )}
            </ControlledMenu>
            {!props.readonly && (
                <ControlledMenu
                    anchorPoint={worldEditor2DAddMarkerMenu_anchorPoint}
                    state={worldEditor2DAddMarkerMenu_isOpen ? "open" : "closed"}
                    direction="right"
                    onClose={(): void => void worldEditor2DAddMarkerMenu_setOpen(false)}
                >
                    {...((): JSX.Element[] => {
                        const menuItems: JSX.Element[] = [];

                        for (let i: number = 0; i < 16; i++) {
                            menuItems.push(
                                <MenuItem onClick={async (): Promise<void> => {}}>
                                    <div
                                        style={{
                                            width: "16px",
                                            height: "16px",
                                            imageRendering: "pixelated",
                                            backgroundImage: "url('resource://images/ui/spritesheets/map_icons.png')",
                                            backgroundPosition: `${(i % 4) * 16}px ${Math.floor(i / 4) * 16}px`,
                                        }}
                                        aria-hidden="true"
                                    />
                                </MenuItem>
                            );
                        }

                        return menuItems;
                    })()}
                </ControlledMenu>
            )} */}
                <CanvasTileEngine
                    engine={engine}
                    renderer={new RendererCanvas() as import("@canvas-tile-engine/core").IRenderer<HTMLDivElement, HTMLImageElement>}
                    config={{
                        scale: Math.min(Math.max(props.dataStorageObject.worldEditor2D.zoom, minScale), maxScale),
                        responsive: "preserve-scale",
                        coordinates: { enabled: true },
                        debug: {
                            enabled: true,
                            hud: { enabled: true, coordinates: true, fps: false /* true */, scale: true, tilesInView: true, topLeftCoordinates: true },
                            eventHandlers: { hover: false },
                        },
                        size: { width: 10000, height: 10000 },
                        backgroundColor: `#${MAP_BACKGROUND_COLOR.map((v: number): string => v.toString(16).padStart(2, "0")).join("")}`,
                        eventHandlers: { drag: true, zoom: true, hover: true, click: true, rightClick: true },
                        // 1 is absurdly laggy, 3 is a little laggy, 4 isn't *too* bad, 8 is good.
                        minScale,
                        maxScale /* 768 */ /* 96 */,
                    }}
                    center={props.dataStorageObject.worldEditor2D.position /* { x: 0, y: 0 } */}
                    onResize={(): void => {
                        if (lastDevicePixelRatio !== devicePixelRatio) {
                            lastDevicePixelRatio = devicePixelRatio;
                            const centerPosition: import("@canvas-tile-engine/core").Coords = engine.getCenterCoords();
                            minScale = calculateMinScale();
                            maxScale = calculateMaxScale();
                            (engine.instance as unknown as import("@canvas-tile-engine/core").RendererDependencies).camera.setScaleLimits(minScale, maxScale); // HACK
                            engine.goCoords(centerPosition.x, centerPosition.y, 0);
                        }
                    }}
                    onClick={(coords, _mouse, client) => {
                        // IDEA: Maybe implement selection or something when a modifier key is held down, or a toggle is active on mobile.
                        // IDEA: Maybe when clicking a chunk, it should be selected and have a button group at the top for actions for it, on maybe it should just open the context menu.
                        // console.debug("Clicked:", coords.snapped, { x: Math.floor(coords.raw.x * 16), y: Math.floor(coords.raw.y * 16) }, coords.raw);
                        if (!engineRef.current) return;
                        if (!mapOverlayImageContextMenuInteractionRef.current) return;
                        function checkIsSupportedHitTestResult(
                            result: import("@canvas-tile-engine/core").HitResult<HTMLImageElement>
                        ): result is import("@canvas-tile-engine/core").HitResult<HTMLImageElement> & { item: WorldEditor2DMapImageItem } {
                            if (!("meta" in result.item)) return false;
                            return true;
                        }
                        const hitTestFirstResult: import("@canvas-tile-engine/core").HitResult<HTMLImageElement> | undefined = engineRef.current.hitTestFirst(
                            coords.raw
                        );
                        const hitTestResults: (import("@canvas-tile-engine/core").HitResult<HTMLImageElement> & { item: WorldEditor2DMapImageItem })[] =
                            engineRef.current.hitTest(coords.raw).filter(checkIsSupportedHitTestResult);
                        if (!hitTestFirstResult) return;
                        if (!checkIsSupportedHitTestResult(hitTestFirstResult)) return;
                        reorderHitTestResults: {
                            const indexInResultsArray: number = hitTestResults.findIndex(
                                (result: import("@canvas-tile-engine/core").HitResult<HTMLImageElement>): boolean => result.handle === hitTestFirstResult.handle
                            );
                            if (indexInResultsArray <= 0) break reorderHitTestResults;
                            hitTestResults.push(...hitTestResults.splice(0, indexInResultsArray));
                        }
                        mapOverlayImageContextMenuInteractionRef.current.targetImageDetails = {
                            // block: { x: Math.floor(coords.raw.x * 16), z: Math.floor(coords.raw.y * 16) },
                            // chunk: { x: coords.snapped.x, z: coords.snapped.y },
                            dimension: props.dataStorageObject.worldEditor2D.dimension,
                            rawPosition: coords.raw,
                            hitTestFirstResult,
                            hitTestResults,
                        };
                        mapOverlayImageContextMenuInteractionRef.current.openContextMenu({ x: client.raw.x, y: client.raw.y });
                    }}
                    onRightClick={(coords, _mouse, client) => {
                        // TODO: Make this work on long press too (on mobile and devices with touch screens only). Or maybe add a modifier key button for mobile where it is a toggle and when it is on, tapping/clicking opens this context menu, maybe the button should be overlayed on top of the map.
                        if (!chunkContextMenuInteractionRef.current) return;
                        chunkContextMenuInteractionRef.current.targetChunkDetails = {
                            block: { x: Math.floor(coords.raw.x * 16), z: Math.floor(coords.raw.y * 16) },
                            chunk: { x: coords.snapped.x, z: coords.snapped.y },
                            dimension: props.dataStorageObject.worldEditor2D.dimension,
                            rawPosition: coords.raw,
                        };
                        chunkContextMenuInteractionRef.current.openContextMenu({ x: client.raw.x, y: client.raw.y });
                    }}
                    onHover={(coords) => {
                        if (!hoverInfoRef.current) return;
                        const chunk: Vector2 = { ...coords.snapped };
                        const block: VectorXZ = { x: Math.floor(coords.raw.x * 16), z: Math.floor(coords.raw.y * 16) };
                        const chunkColorData = cachedChunkColorData.get(chunk.x)?.get(chunk.y);
                        biomeDetailsRenderer: if (typeof chunkColorData === "object") {
                            const biomeId: number | undefined = chunkColorData.biomeData[offsetTo2DChunkBlockColorDataIndex(block) / 4];
                            if (biomeId === undefined) break biomeDetailsRenderer;
                            const biomeNamespacedId: string | undefined = getBiomeNamespacedIdFromNumericId(
                                biomeId,
                                typeof biomeIdsTable === "object" ? biomeIdsTable : undefined
                            );
                            const height: number | undefined = chunkColorData.heightMap?.[offsetTo2DChunkBlockColorDataIndex(block) / 4];
                            const minHeight: number | undefined = chunkColorData.heightRange?.[0];
                            hoverInfoRef.current.textContent = `Biome: ${
                                biomeNamespacedId ??
                                (biomeId === -1 ? "placeholder biome"
                                : biomeId === -2 ? "no data"
                                : biomeId < 10000 ? "Unknown"
                                : biomeIdsTable === "error" ? "<BiomeIdsTable Error>"
                                : biomeIdsTable === "loading" ? "<Loading BiomeIdsTable...>"
                                : biomeIdsTable === undefined ? "<ERROR: BiomeIdsTable never started loading>"
                                : "Unknown (custom)")
                            } (${formatter.format(biomeId)})\nHeight: ${
                                height !== undefined ?
                                    minHeight !== undefined ?
                                        height === 0 ?
                                            `void (${formatter.format(height - 1 + minHeight)}) (absolute: ${formatter.format(height)})`
                                        :   `${formatter.format(height - 1 + minHeight)} (absolute: ${formatter.format(height)})`
                                    : height === 0 ? `void (absolute: ${formatter.format(height)})`
                                    : `${formatter.format(height - 1)} (if minY=0) (absolute: ${formatter.format(height)})`
                                :   "N/A"
                            }\nCoordinates: ${formatter.format(block.x)}, ${formatter.format(block.z)}\nChunk: ${formatter.format(chunk.x)}, ${formatter.format(
                                chunk.y
                            )}${
                                (
                                    props.dataStorageObject.worldEditor2D.showCorrespondingNetherOrOverworldCoordinates &&
                                    // netherScale !== null &&
                                    ["overworld", "nether", 0, 1].includes(props.dataStorageObject.worldEditor2D.dimension)
                                ) ?
                                    ["overworld", 0].includes(props.dataStorageObject.worldEditor2D.dimension) ?
                                        netherScale === undefined ?
                                            "\nNether Coordinates: Loading...\nNether Chunk: Loading..."
                                        :   `\nNether Coordinates: ${formatter.format(Math.floor((coords.raw.x * 16) / (netherScale ?? 8)))}, ${formatter.format(
                                                Math.floor((coords.raw.y * 16) / (netherScale ?? 8))
                                            )}\nNether Chunk: ${formatter.format(Math.floor(coords.raw.x / (netherScale ?? 8)))}, ${formatter.format(
                                                Math.floor(coords.raw.y / (netherScale ?? 8))
                                            )}`
                                    : netherScale === undefined ? "\nOverworld Coordinates: Loading...\nOverworld Chunk: Loading..."
                                    : `\nOverworld Coordinates: ${formatter.format(Math.floor(coords.raw.x * 16 * (netherScale ?? 8)))}, ${formatter.format(
                                            Math.floor(coords.raw.y * 16 * (netherScale ?? 8))
                                        )}\nOverworld Chunk: ${formatter.format(Math.floor(coords.raw.x * (netherScale ?? 8)))}, ${formatter.format(
                                            Math.floor(coords.raw.y * (netherScale ?? 8))
                                        )}`
                                :   ""
                            }`;
                        } else {
                            hoverInfoRef.current.textContent = `Biome: no data\nHeight: N/A\nCoordinates: ${formatter.format(block.x)}, ${formatter.format(block.z)}\nChunk: ${formatter.format(chunk.x)}, ${formatter.format(chunk.y)}${
                                (
                                    props.dataStorageObject.worldEditor2D.showCorrespondingNetherOrOverworldCoordinates &&
                                    // netherScale !== null &&
                                    ["overworld", "nether", 0, 1].includes(props.dataStorageObject.worldEditor2D.dimension)
                                ) ?
                                    ["overworld", 0].includes(props.dataStorageObject.worldEditor2D.dimension) ?
                                        netherScale === undefined ?
                                            "\nNether Coordinates: Loading...\nNether Chunk: Loading..."
                                        :   `\nNether Coordinates: ${formatter.format(Math.floor((coords.raw.x * 16) / (netherScale ?? 8)))}, ${formatter.format(
                                                Math.floor((coords.raw.y * 16) / (netherScale ?? 8))
                                            )}\nNether Chunk: ${formatter.format(Math.floor(coords.raw.x / (netherScale ?? 8)))}, ${formatter.format(
                                                Math.floor(coords.raw.y / (netherScale ?? 8))
                                            )}`
                                    : netherScale === undefined ? "\nOverworld Coordinates: Loading...\nOverworld Chunk: Loading..."
                                    : `\nOverworld Coordinates: ${formatter.format(Math.floor(coords.raw.x * 16 * (netherScale ?? 8)))}, ${formatter.format(
                                            Math.floor(coords.raw.y * 16 * (netherScale ?? 8))
                                        )}\nOverworld Chunk: ${formatter.format(Math.floor(coords.raw.x * (netherScale ?? 8)))}, ${formatter.format(
                                            Math.floor(coords.raw.y * (netherScale ?? 8))
                                        )}`
                                :   ""
                            }`;
                        }
                    }}
                    style={{
                        display: "flex",
                        width: "100%",
                        height: "100%",
                        backgroundColor: `#${MAP_BACKGROUND_COLOR.map((v: number): string => v.toString(16).padStart(2, "0")).join("")}`,
                    }}
                    onCoordsChange={(coords: import("@canvas-tile-engine/core").Coords): void => {
                        props.dataStorageObject.worldEditor2D.position = { ...coords };
                    }}
                    onZoom={(scale: number): void => {
                        props.dataStorageObject.worldEditor2D.zoom = scale;
                        engine.clearLayer(1);
                        if (
                            typeof props.dataStorageObject.worldEditor2D.showGrid === "number" ?
                                scale >= props.dataStorageObject.worldEditor2D.showGrid
                            :   props.dataStorageObject.worldEditor2D.showGrid
                        ) {
                            engine.drawGridLines(1, 1, "#1e293b", 1);
                        }
                        if (portalsRendered && props.dataStorageObject.worldEditor2D.dataOverlays.portals) portalsRendered = renderPortalsOnMap(scale);
                        if (playersRendered && props.dataStorageObject.worldEditor2D.dataOverlays.players) playersRendered = renderPlayersOnMap(scale);
                        if (integrationOverlayRenderState !== false && props.dataStorageObject.worldEditor2D.dataOverlays.integrationOverlays !== false) {
                            integrationOverlayRenderState = renderIntegrationOverlaysOnMap(
                                scale,
                                false,
                                props.dataStorageObject.worldEditor2D.dataOverlays.integrationOverlays
                            );
                        }
                    }}
                >
                    <CanvasTileEngine.DrawFunction layer={0}>
                        {(
                            ctx: unknown,
                            coords: import("@canvas-tile-engine/core").Coords,
                            config: Required<import("@canvas-tile-engine/core").CanvasTileEngineConfig>
                        ): void => {
                            if (!(ctx instanceof CanvasRenderingContext2D)) return;
                            if (ctx !== lastCtx) {
                                lastCtx = ctx;
                                // For some reason this needs to be put inside of a queueMicrotask in order to work.
                                queueMicrotask((): void => void (ctx.imageSmoothingEnabled = false));
                            }
                            if (mapReset) onMapContentsReset();
                            if (!portalsRendered && props.dataStorageObject.worldEditor2D.dataOverlays.portals) {
                                portalsRendered = renderPortalsOnMap(config.scale);
                            } else if (portalsRendered && !props.dataStorageObject.worldEditor2D.dataOverlays.portals) {
                                portalsRendered = !renderPortalsOnMap(config.scale, true);
                            }
                            if (!playersRendered && props.dataStorageObject.worldEditor2D.dataOverlays.players) {
                                playersRendered = renderPlayersOnMap(config.scale);
                            } else if (playersRendered && !props.dataStorageObject.worldEditor2D.dataOverlays.players) {
                                playersRendered = !renderPlayersOnMap(config.scale, true);
                            }
                            // OPTIMIZE: This is comparing many properties every frame and needs to be optimized. The else if returns true every frame if all of the overlays are not set to the same enabled state.
                            if (
                                integrationOverlayRenderState !== props.dataStorageObject.worldEditor2D.dataOverlays.integrationOverlays &&
                                (typeof integrationOverlayRenderState === "boolean" ||
                                    typeof props.dataStorageObject.worldEditor2D.dataOverlays.integrationOverlays === "boolean")
                            ) {
                                integrationOverlayRenderState = renderIntegrationOverlaysOnMap(
                                    config.scale,
                                    integrationOverlayRenderState,
                                    props.dataStorageObject.worldEditor2D.dataOverlays.integrationOverlays
                                );
                            } else if (
                                typeof integrationOverlayRenderState !== "boolean" ||
                                typeof props.dataStorageObject.worldEditor2D.dataOverlays.integrationOverlays !== "boolean"
                            ) {
                                integrationOverlayRenderState = renderIntegrationOverlaysOnMap(
                                    config.scale,
                                    integrationOverlayRenderState,
                                    props.dataStorageObject.worldEditor2D.dataOverlays.integrationOverlays
                                );
                            }
                            const size = { width: ctx.canvas.width, height: ctx.canvas.height };
                            const scale = config.scale / (config.size.width / size.width);
                            const bounds: { min: Vector2; max: Vector2 } = {
                                min: { ...coords },
                                max: { x: coords.x + size.width / scale, y: coords.y + size.height / scale },
                            };
                            const blockBounds: { min: VectorXZ; max: VectorXZ } = {
                                min: { x: Math.floor(bounds.min.x * 16), z: Math.floor(bounds.min.y * 16) },
                                max: { x: Math.ceil(bounds.max.x * 16), z: Math.ceil(bounds.max.y * 16) },
                            };
                            drawCachedChunks_v4(ctx, bounds, blockBounds, size, scale);
                            // function areMapPositionDetailsDifferent(a: ComparisonMapPositionDetails, b: ComparisonMapPositionDetails): boolean {
                            //     if (a.coords.x !== b.coords.x || a.coords.y !== b.coords.y) return true;
                            //     if (a.scale !== b.scale) return true;
                            //     if (a.size.width !== b.size.width || a.size.height !== b.size.height) return true;
                            //     return false;
                            // }
                            void lastMapPositionDetails; // TEMP
                            if (
                                lastMapDrawCall >
                                Date.now() - 5 /* &&
                                (!lastMapPositionDetails ||
                                    areMapPositionDetailsDifferent(lastMapPositionDetails, { coords, scale: config.scale, size: size }) ||
                                    lastMapDrawCall > Date.now() - 10) */
                            ) {
                                return;
                            }
                            lastMapDrawCall = Date.now();
                            lastMapPositionDetails = { coords, scale, size };
                            cullCachedOutOfBoundsChunks(bounds);
                            // cullCachedOutOfBoundsImageBitmaps(bounds, scale);
                            cullEmptyZoomParallelChunkImageBitmapLists(scale);

                            // // Wait for the level.dat to finish attempting to load before loading chunk data.
                            // if (isOldWorld === undefined && levelDatLoaded === "loading") return;

                            // void loadChunksInBounds(bounds);
                            // loadChunkImageBitmapsInBounds(bounds, scale);

                            // ~DEBUG
                            // if (!cachedChunkColorData[5]?.[6]) {
                            //     cachedChunkColorData[5] ??= {};
                            //     const chunkColorData = new Uint8Array(16 * 16 * 4);
                            //     const columnColors: [r: number, g: number, b: number, a: number][] = [
                            //         [255, 0, 0, 255],
                            //         [0, 255, 0, 255],
                            //         [0, 0, 255, 255],
                            //         [255, 255, 0, 255],
                            //         [255, 0, 255, 255],
                            //         [0, 255, 255, 255],
                            //         [255, 255, 255, 255],
                            //         [0, 0, 0, 255],
                            //         [128, 128, 128, 255],
                            //         [192, 192, 192, 255],
                            //         [64, 64, 64, 255],
                            //         [96, 96, 96, 255],
                            //         [32, 32, 32, 255],
                            //         [48, 48, 48, 255],
                            //         [16, 16, 16, 255],
                            //         [24, 24, 24, 255],
                            //     ];
                            //     for (let x = 0; x < 16; x++) {
                            //         for (let z = 0; z < 16; z++) {
                            //             const index: number = offsetTo2DChunkBlockColorDataIndex({ x, z });
                            //             [chunkColorData[index], chunkColorData[index + 1], chunkColorData[index + 2], chunkColorData[index + 3]] = columnColors[x]!;
                            //         }
                            //     }
                            //     cachedChunkColorData[5][6] = chunkColorData;ctx.putImageData()
                            // }

                            // ctx.fillStyle = "#ff0000";
                            // ctx.fillRect(56, 45, 12, 56);
                            // console.log(ctx, coords, config);
                        }}
                    </CanvasTileEngine.DrawFunction>
                    {(typeof props.dataStorageObject.worldEditor2D.showGrid === "number" ?
                        props.dataStorageObject.worldEditor2D.zoom >= props.dataStorageObject.worldEditor2D.showGrid
                    :   props.dataStorageObject.worldEditor2D.showGrid) && <CanvasTileEngine.GridLines cellSize={1} strokeStyle="#1e293b" layer={1} />}
                </CanvasTileEngine>
                {/* <div style={{ maxHeight: "round(down, 100%, 128px)", display: "flex", justifyContent: "center", aspectRatio: "1 / 1" }}>
                <canvas
                    width={128}
                    height={128}
                    class="map-renderer-canvas piximg"
                    style="max-width: round(down, 100%, 128px); max-height: round(down, 100%, 128px);"
                    ref={mergeRefs(canvasRef, props.canvasRef)}
                    onContextMenu={(event: TargetedMouseEvent<HTMLCanvasElement>): void => void onCanvasRightClick(event)}
                />
            </div> */}
            </div>
        );
    }
    return <Contents />;
}
