# v1.0.0

-   Full release

# v1.0.0-rc.1

## Additions

-   Windows builds are now code signed.

## Fixes

-   Fixed a bug where the image used for corrupted or errored chunks on the 2D world map was not scaled properly and as such was rendered very brokenly.
-   The "+" and settings buttons on the mobile friendly layout of the start screen are now black instead of white when in light mode.
-   The delete buttons to the right of the entries in the data folders settings are now black instead of white when in light mode.
-   Fixed a bug where the pack icons in the "Packs" tab and map previews in the "Maps" tab wouldn't render when the screen width was too small due to the column width shrinking below `128px`, the column now has a minimum width of `128px`.
-   Fixed a bug where the `<code>` HTML tags in the description of the `nbt` query (and `contents` query for the "View Files" left sidebar tab) in the main page of the search syntax help info menus of the following left sidebar tabs were rendered as plain text:
    -   Players
    -   Entities
    -   Maps
    -   Ticks
    -   Ticking Areas
    -   View Files

# v1.0.0-beta.46

## Critical Fixes

-   Fixed a bug where the search loading screen blocked input in many left sidebar tabs, forcing users to wait for the loading to finish.

## Additions

-   Added Async Mode to the "View Files" tab ([#55](https://github.com/8Crafter-Studios/Bedrock-World-Editor/issues/55)).
-   LevelDB entries in the "Ticking Areas" tab now have a context menu with an option to delete them ([#58](https://github.com/8Crafter-Studios/Bedrock-World-Editor/issues/58)). The context menu also has options for copying the value of the table cell that was right clicked, with multiple format options depending on the column the cell was in.
-   LevelDB entries in the "Entities" tab now have a context menu with an option to delete them ([#58](https://github.com/8Crafter-Studios/Bedrock-World-Editor/issues/58)). The context menu also has options for copying the value of the table cell that was right clicked, with multiple format options depending on the column the cell was in.
-   The context menu for entries in the "Ticks" tab now has options for copying the value of the table cell that was right clicked, with multiple format options depending on the column the cell was in.
-   The initial loading screen of the "Entities" tab is now much more informative.
-   Add under construction notice to "Entities" tab when no LevelDB is present.

## Changes

-   When copying the location of a player on the 2D world map, whole number coordinates now have a `.0` appended so that if those coordinates are used in Minecraft, Minecraft doesn't treat it as `.5`.
-   Lots of changes to how the compact mode of the "Location" column of the "Entities" left sidebar tab displays the dimension of entities.

## Removals

-   The contents of non-NBT entries are no longer directly searchable in the View Files tab without using a query (you can still search the contents with the `contents` query, but if you search without a query, it will only search the key name now). This is to improve performance.

## Fixes

-   Fixed a bug where the "Location" column of the "Entities" left sidebar tab would display the numeric IDs of custom dimensions instead of their namespaced IDs.
-   Fixed a bug where the "Location" column of the "Maps" left sidebar tab would display the coordinates to 3 decimal places even though they are always integers.
-   Fixed a bug where the "Scale" column of the "Maps" left sidebar tab would display the scale to 3 decimal places even though it is always an integer.
-   Fixed the search loading screen being offcenetered in many left sidebar tabs.
-   The search progress of the left sidebar tabs now accounts for entries skipped by the content type filters.
-   The "Name" column of the "Entities" left sidebar tab now displays "null" instead of "N/A" when the entity has no name tag.
-   The "Name" column of the "Entities" left sidebar tab now displays "" instead of "N/A" when the entity has a name tag that is an empty string.
-   The following left sidebar tabs now preserve `-0` in displayed values:
    -   Entities
    -   Ticking Areas
    -   Players
-   `-0` is now preserved when copying the location of a player on the 2D world map.
-   The `Delete LevelDB Entry` and `Delete File` options in the context menu of entries in the left sidebar tabs are now hidden in read-only mode.
-   The "Packs" tab no longer says "The packs sub-tab is not supported for this tab, there is no associated LevelDB." when the world has no associated LevelDB.

## Performance Improvements

-   The entity dimension reading from digest when opening the "Entities" tab is now aborted if you switch off of the tab.

# v1.0.0-beta.45

## Additions

-   Added a World Settings editor to the "World Settings" left sidebar tab and sub-tabs of content type `LevelDat` (such as the `level.dat`, `level.dat_old`, and `level.dat_new` files).
    -   The World Settings editor has an Achievements section that shows you whether achievements are enabled, lists why they aren't (when achievements are disabled), and has a button to reenable achievements ([#51](https://github.com/8Crafter-Studios/Bedrock-World-Editor/issues/51)).
        -   The Achievements section also has a section for achievements disabling risks, which are settings that don't prevent achievements and you can play the world with them on and still get achievements, but if you try to edit the world in Minecraft's edit world screen, it will say achievements are disabled (even though they aren't), and if you change a setting in the Minecraft edit world screen and save the changes, then it will actually disable achievements again until you reenable them with the app. There is also a button to remove all of these risks (separate from the reenable achievements button), which will change the settings to remove the risk. For example, a world being a flat world is an achievements disabling risk, and if you click the button to remove the risks, it will change the world generator type to either Infinite or Void (depending on what you select in the prompt). As another example, experimental toggles are also an achievements disabling risk, so the button will also disable all experimental toggles.
-   Added support for `SubChunkPrefix` version `0x0A` (v10).
-   Added support for the `NBTRegistry` content type.
-   Added support for the `NBTRegistryBackup` content type.
-   Added the "Out-of-Bounds Value Action" option to the "Advanced" settings section in the new "Node Editor" subsection of the new "Editors" subsection.

## Changes

-   Float values inputted into the Node editor are now converted to 32-bit floats so that the displayed value matches the value that would be saved to the NBT.
-   The Node editor no longer allows you to input non-integer values for bytes, floats, and ints.
-   The Node editor no longer allows you to input `-0` for byte, float, int, and long values (it will be replaced with `0` and show a warning) (long values were already turned into `0` before this update but didn't show a warning before).
-   The Node editor no clamps out-of-bounds values for byte, float, int, and long values. This can be changed in settings to one of several options:
    -   `Discard Bits (Automatic Signedness)`: Discards higher bits, if the value is negative it will discard bits as if it was a signed integer, if it is positive it will discard bits as if it was an unsigned integer. If the value is not an integer, it will clamp the value instead. ex. for a byte, -129 would become 127 and 384 would become 128.
    -   `Discard Bits (Signed)`: Discards higher bits, will discard bits as if it was a signed integer. If the value is not an integer, it will clamp the value instead. ex. for a byte, -129 would become 127 and 384 would become -128.
    -   `Clamp (Default)`: Clamp the value to the closest bound. ex. for a byte, -129 would become -128 and 384 would become 255.
    -   `Error`: Treats it like an error and does not allow the input, like how it responds to entering NaN into a byte's value.
    -   `Ignore With Warning`: Ignores the issue and lets you enter the value anyways, but flashes the text box yellow and (in the future) shows a warning message.
    -   `Ignore`: Ignores the issue and lets you enter the value anyways.
-   The tab opened by the "World Settings" left sidebar tab is now named "World Setttings" instead of "level.dat".
-   Miscellaneous NBT schema fixes and improvements, see the [`mcbe-leveldb` changelog](https://github.com/8Crafter-Studios/mcbe-leveldb/blob/main/Changelog.md) for more details (v1.0.0-beta.44 used v1.30.0 of `mcbe-leveldb`, this version uses v1.31.0).

## Fixes

-   The generator type line in the world hover info in the world selection menu now displays generator types `3` and `4` as `nether` and `the_end` respectively.
-   Fixed a bug where a sub-tab's data could not be exported as binary while in raw mode.
-   Fixed a bug where a TODO comment was visible at the top of the context menu for tabs.
-   Fixed a bug where editing the data of a sub-tab of content type `Map` in the Node editor or hex editor would not update the contents of the Prismarine-NBT or SNBT editors in some cases.
-   The delete tag button in the Node editor is now black instead of white when in light mode.
-   Nodes in the Node editor now have a background color defined for hovering over a selected node while in light mode.
-   The detection of the Better on Bedrock and WorldEdit Bedrock integrations will no longer error while checking the world behavior packs or world behavior pack history if the corresponding files are not present.
-   Fixed a bug where the parsers for the following content types could put unnecessary `name` properties into certain compounds in the parsed data (this didn't causes any issues aside from a few warnings in the Prismarine-NBT editor):
    -   `SubChunkPrefix`
    -   `LegacyTerrain`

# v1.0.0-beta.44

> [!IMPORTANT]
> Due to an Apple Developer account transfer, if you are on macOS and have an earlier version of the app installed, you need to manually update it to this version or later for automatic updates to work again.

## Additions

-   Added paths to the world folder locations for LeviLauncher on macOS (when using MetalSharp Wine or an isolated instance).
-   Added the "NBT..." submenu to the "Export As..." submenu of the context menu of sub-tabs, this submenu allows for exporting the data in the chosen NBT format.
-   Added a check to ensure no files are locked before deleting the existing files from the world when saving the world.
-   Added 2 new save modes: semi-unsafe mode and extra unsafe mode
    -   Semi-unsafe mode skips the new locked check, other than that it is like normal mode.
    -   Extra unsafe mode is like unsafe mode but is able to write to locked files.

## Changes

-   When using the `Export As... > Binary` context menu option of sub-tabs, it now will default to using the correct file extension for the content type being exported (when applicable), and have a separate type option for it in the save dialog.
-   When using the `Export As... > Binary` context menu option of sub-tabs, the "NBT Binary" type now uses the `.nbt` file extension instead of `.dat`.
-   When using the `Export As... > Binary` context menu option of sub-tabs, the "NBT Binary" type no longer shows up for data that isn't actually stored as NBT data when converted to binary.
-   The `Export As... > Binary` context menu option of sub-tabs now displays the file type in the option name in addition to "Binary" (when applicable) (ex. `Export As... > MCSTRUCTURE File/Binary`), or when the format data is unavailable, the option will display an error in the name and be displayed in red.
-   The "Dependencies" column of the packs tab now says "1 dependency" instead of "1 dependencies" when there is only 1 dependency.
-   Holding ALT while saving now saves in extra unsafe mode instead of unsafe mode, unsafe mode can be used via ALT+SHIFT, and semi-unsafe mode can be used via SHIFT (unsafe mode and semi-unsafe mode currently cannot be used via CTRL+S, but can be done via the "Save Tab" option in the context menu of tabs).

## Fixes

-   The app no longer copies the world folders that are supposed to be excluded from the copy when opening the world in read-only mode. This fixes the issue where worlds could take much longer to open when opening them in read-only mode than in copy until save mode.
-   Fixed a bug where the "Delete Chunks in Range" button on the 2D world map would throw an error before deleting chunks unless both a LevelDB and the `chunks.dat` file were present in the world.
-   Fixed incorrect duration measurement in the dialog after deleting chunks in range on the 2D world map.
-   The "Delete Chunks in Range" button on the 2D world map is now hidden in read-only mode.
-   The `Delete chunk` context menu item on the 2D world map is now hidden in read-only mode.
-   The map image replacement context menu options in the Map editor are now hidden in read-only mode.
-   The delete tag and add tag buttons in the Node editor are now hidden in read-only mode.
-   The Node editor no longer renders all nodes as if they are hovered when the editor is in read-only mode.

# v1.0.0-beta.43

> [!IMPORTANT]
> This update was not released for macOS devices due to an Apple Developer account transfer.

## Additions

-   Added paths to the world folder locations for the new LeviLauncher path.
-   Added paths to the extra world folder locations for the new LeviLauncher path inside of mounted Windows volumes.
-   Added paths to the world folder locations for BedrockOnLinux.
-   Added the ability to hide worlds. If you right click a world in the world selection menu and select "Hide", the world will no longer show up in the world selection menu. You can see all hidden worlds in the "Hidden Worlds" settings section, where you can open them like you would in the world selection menu, or unhide them by right clicking and selecting "Unhide".
-   Added the "Hidden Worlds" settings section.

## Fixes

-   When using the `Help > Check for Updates...` menu bar item, it can now show an error dialog instead of failing silently when something goes wrong while downloading the update.

## Performance Improvements

-   Fixed severe lag spikes while scrolling in settings sections in some cases.
-   Minor optimizations to the refreshing of the contents of the world selector, the app now only checks if the `minecraft:` and `minecraft-preview:` protocols are registered when the world selector is rendered, and not when the world selector is refreshed.

# v1.0.0-beta.42

> [!IMPORTANT]
> This update was not released for macOS devices due to an Apple Developer account transfer.

## Additions

-   Added an integration with the [Better on Bedrock](https://wiki.foxystar.net/docs/maps/better-on-bedrock/) add-on.
-   Added an additional message to the "Detected" mode of the "Integrations" left sidebar tab for when no integrations are detected and all integrations have finished loading that says `Click "Undetected" at the top to see a list of supported integrations.`.
-   Added support for the Editor Edition of [8Crafter's Server Utilities & Debug Sticks](https://wiki.8crafter.com/andexdb/) add-on for detecting player's names.

## Changes

-   Integrations in the "Integrations" left sidebar tab are now always shown in their default order instead of in the order of when they finished loading.

## Fixes

-   The WorldEdit Bedrock integration can now be detected even when no dynamic properties from the add-on are present, as long as the pack is on the world or in the world's pack history.

# v1.0.0-beta.41

## Critical Fixes

-   Fixed bugs where the SNBT editor could not parse single quoted strings or keys that had escaped single quotes or escaped double quotes, or parse double quoted strings or keys that had escaped single quotes or escaped double quotes.
-   Fixed a bug where the SNBT editor would throw an error for the last item of a typed array if there was neither a trailing comma somewhere after it nor a closing bracket immediately after it.

## Additions

-   The SNBT editor now supports `_` numeric separators in numbers.
-   The Prismarine-NBT editor now supports `"NaN"`, `"Infinity"`, and `"-Infinity"` for float and double values.
-   Added support for `NaN`, `Infinity`, and `-Infinity` for float and double values in the SNBT editor.
-   Added support for `NaN` for float and double values in the Node editor.
-   The Node editor now allows you to input `Infinity` and `-Infinity` case-insensitively for float and double values.
-   The Node editor now displays `-0` float and double values as `-0` instead of `0`.
-   Exporting the contents of a sub-tab as `Prismarine-NBT JSON` or `Prismarine-NBT JSON (+Metadata)` now preserves `"NaN"`, `"Infinity"`, and `"-Infinity"` for float and double values.
-   Exporting the contents of a sub-tab as `Prismarine-NBT JSON` or `Prismarine-NBT JSON (+Metadata)` now preserves `-0` values.
-   Exporting the contents of a sub-tab as `JSON` now preserves `-0` values (this is not supported for JSONC data yet though).

## Changes

-   The app no longer copies the `lamium` folder of worlds when they are opened, and when saving it does not delete item (before it would delete item to replace item with the copied version from the temp folder). This will fix an issue where world with lots of [Lamium](https://github.com/amatouhake/Lamium) data would take a very long time to open or save.
-   The SNBT editor now quotes all string values.
-   The string value quoting logic of the SNBT editor now matches the format specified on the [Minecraft Wiki](https://minecraft.wiki/w/NBT_format#Conversion_to_SNBT).
-   The `Data3D` parser/serializer can now read data that only has empty subchunks, the previous check has been removed since the game will actually write all subchunks as empty subchunks to `Data3D` if the `Data3D` data was previously corrupted.
-   The `0x` and `0b` number base prefixes are now case sensitive in the SNBT editor.
-   Parentheses are now treated as brackets in the SNBT editor.

## Fixes

-   Major fixes to the SNBT TextMate grammar (syntax highlighting).
-   Fixed bracket colorization, "Go to Bracket", and "Developer: Inspect Tokens" in the SNBT editor.
-   Fixed a bug where the `biomes.palette` field of the `Data3D` NBT schemas had the `minItems` and `maxItems` set to `4096` instead of being undefined.
-   Fixed a bug where the SNBT editor would parse single quoted strings or keys that had an even number of unescaped single quotes in them as if they were escaped instead of throwing an error.
-   The SNBT editor now allows `+` prefixes on numbers in typed arrays.
-   The SNBT editor now allows `+` or `-` prefixes on binary base numbers (ex. `-0b1001`).
-   The SNBT editor no longer allows decimal values in bytes, shorts, ints, and longs.
-   The SNBT editor no longer allows exponential notation on bytes, shorts, ints, and longs.
-   The SNBT editor no longer allows the `0x` and `0b` number base prefixes in floats and doubles.
-   The SNBT editor no longer allows lone `+`, `-`, or `.` characters as numbers.
-   The SNBT editor no longer allows lone `+.` or `-.` as numbers.
-   The SNBT editor no longer allows exponential notation numbers that don't have any digits before the `e`.
-   The SNBT editor no longer quotes keys with a name of `true` or `false`.
-   The Node editor no longer allows you to input `Infinity` or `-Infinity` for byte, short, int, and long values.
-   Fixed a bug where `true` or `false` values in longArrays in the SNBT editor would make the data unparseable.

# v1.0.0-beta.40

## Critical Fixes

-   Fixed a bug where the `Import Structures` and `Import Structure Folders` buttons in the "Structures" left sidebar tab were unable to import `format_version` `2` mcstructure files.

## Changes

-   Major heightmap rendering improvements. One major benefit of this is that brightening tints on full brightness and saturation colors are now visible, for example on a river. These improvements should massively enhance heightmap visibility and consistency.
-   Changed the color on the 2D world map for the deep dark biome from `rgb(0, 0, 0)` to `rgb(5, 10, 10)` to make the heightmap visible on it.

## Fixes

-   Fixed a bug where the `structure.palette.default` field of the `StructureTemplate` and `StructureTemplateRaw` NBT schemas was marked as required (it isn't present when saving blocks is disabled).
-   Fixed the types of the items in the `intArray`s in the `structure.block_indices` list field of the `StructureTemplate` and `StructureTemplateRaw` NBT schemas when the schemas are converted to JSON schemas.

# v1.0.0-beta.39

## Critical Fixes

-   Fixed a bug where arrays nested directly inside of lists could crash the Node editor.
-   The Prismarine-NBT and SNBT editors now display `-0` float and double values as `-0` instead of `0`, which means `-0` is now preserved.
-   The text editor now displays `-0` values from JSON data as `-0` instead of `0`, which means `-0` is now preserved (this is not supported for JSONC data yet though).
-   Fixed a bug where the select open tab dialog would throw an error while trying to load the list of open tabs.

## Additions

-   Added a players overlay to the 2D world map.
-   Added support for zlib-compressed mcstructure files.
-   The "Packs" left sidebar tab can now read the packs list from worlds downloaded from Realms.
-   When a structure in the "Structures" left sidebar tab contains an array larger than `0xffffff` (16,777,215), it will now show an orange warning icon instead of a red "N/A".
-   Added error screens for when an editor fails to render.
-   Added an error screen for when the data conversion to binary for the hex editor fails.
-   The hex editor can now handle much larger data (it no longer has a stack size error with very large data, though data that is larger than the maximum array length will still throw an error).
-   Added a loading screen when switching modes in the "Packs" left sidebar tab.
-   Added styling to text boxes in dialogs.

## Changes

-   The "Players" left sidebar tab now displays `Unknown Dimension` in red instead of the base text color.
-   The "Entities" left sidebar tab now displays `Unknown Dimension` in red instead of the base text color.
-   The "Entities" left sidebar tab now displays `Dimension Unavailable` in gray instead of the base text color.
-   When a node in the Node editor has exactly one child, it now says "entry" instead of "entries".

## Fixes

-   NBT data with an array larger than `0xffffff` (16,777,215) is now able to be edited and will no longer show an unrelated error message.
-   Fixed a bug where in some cases the root object of the Node editor would not preserve its expansion state when switching tabs or modes.
-   Fixed portal icons on the 2D world map sometimes being slightly blurry.
-   Fixed a bug where the "Entities" left sidebar tab would show `Unknown Dimension` instead of `Dimension Unavailable` when the dimension cannot be displayed because the world is too large so it isn't checking it to improve performance.
-   Fixed a bug where in some cases the Prismarine-NBT editor would use multiple separate schemas at once.
-   The icons of some options in the "Open..." menu on the start screen are now displayed in black instead of white when in light mode, so that they are visible in light mode.
-   Chunks with no data no longer display as loading indefinitely on the 2D world map when the `level.dat` and `level.dat_old` files are both corrupted or missing.
-   `chunks.dat` chunks no longer display as loading indefinitely on the 2D world map when the `level.dat` and `level.dat_old` files are both corrupted or missing.

# v1.0.0-beta.38

## Critical Fixes

-   Fixed an issue where pasting in editors that used Monaco Editor did not work in the packaged app ([#1](https://github.com/8Crafter-Studios/Bedrock-World-Editor/issues/1)).

## Additions

-   Added a splash screen.
-   Added the ability to drag and drop files and folders into the app window to open them.
-   Added a delete button to the Node editor, which deletes the selected nodes.
-   Added the ability to close tabs while they are making the temporary copy of the files during the initial loading, closing a tab while it is loading cancels the copy operation, meaning if you accidentally open a massive folder that is taking a long time to load, you can just close the tab to stop it instead of using end task/process to kill the process.
-   Added a "Files" mode to the "View Files" left sidebar tab, which allows you to see the files in the world folder (certain files/folders are excluded: anything starting with `.`, the `db` folder, the `resource_packs` folder, and the `behavior_packs` folder). The list of LevelDB entries (which is what was in the tab prior to this update) is accessible through the default "LevelDB" mode.
-   The app now supports worlds from versions before Pocket Edition v0.2.0 Alpha. Meaning all versions are now fully supported.
-   Added full support for Minecraft China Edition.
-   Added full support for the Minecraft China Edition dev dimensions.
-   Added detections for worlds from versions that are affected by the "Fragile LevelDB" bug. If a world is detected as having this bug, there will be a little legacy glass pane icon on the tab and there will be a warning before saving the world. If you proceed with the save of the world, the icon will switch to a shattered glass pane icon (which is actually one of the early glass pane textures) and there will be no warnings before saving that world until to tab is closed and reopened.
    -   This "Fragile LevelDB" bug affects ALL NBT/LevelDB/world editor, anything that modifies the LevelDB, including things like the Universal Minecraft Editor/Tool.
    -   The bug is that if you access the LevelDB on the world, the world will be very broken (it will work fine on versions not affected by the bug, but the versions that are affected will behave very strangely). Some effects of the bug include: World data wipes, extremely slow chunk loading and lag spikes, instant crashes (on low-end devices), extremely long world loading using 100% CPU, rubberbanding, etc.
    -   The bug was fixed in beta 1.2.0.11. It is known to happen from 0.9.0 until 1.2.0.11. <!-- TODO: When it is figured out what 0.9.0 build added the bug, update this. -->
-   Added support for opening and editing NBT files directly (as in not part of a world) ([#11](https://github.com/8Crafter-Studios/Bedrock-World-Editor/issues/11)).
-   Added support for opening and editing LevelDBs directly (as in not part of a world) ([#12](https://github.com/8Crafter-Studios/Bedrock-World-Editor/issues/12)).
-   Added the "Heightmap" render type to the 2D world map.
-   `LevelDat` `StorageVersion` `1` is now supported.
-   Added the paths to the world folder locations for Minecraft China Edition on macOS to the config.
-   Added support for editing the `LegacyBlockExtraData` content type.
-   Added support for the `JigsawStructureBlueprint` content type.
-   Added support for the `POITypes` content type.
-   Added support for the `POIRegionRegistry` content type.
-   Added support for the `POIRegion` content type.
-   Added support for the `PlayerDat` content type.
-   Added support for the `LANPlayerDat` content type.
-   Added support for the `EntitiesDat` content type.
-   Added support for the `ChunksDat` content type.
-   Added support for the `ImportedChunksDat` content type.
-   Added support for the `LegacyConsolePlayer` content type.
-   Added support for the `VersionEnchant` content type (MCCE exclusive).
-   Added support for the `VersionMarkInsert` content type (MCCE exclusive).
-   Added support for the `unknown0x70` content type (MCCE exclusive).
-   Added support for the `unknown0x71` content type (MCCE exclusive).
-   Added support for the `SSTCommandLog` content type (MCCE exclusive).
-   Added support for the `SSTHashRegistry` content type (MCCE exclusive).
-   Added support for the `MCChinaDevDimension` content type (MCCE exclusive).
-   Added support for the `NeteaseData` content type (MCCE exclusive).
-   Added support for the `NeteaseScriptGid` content type (MCCE exclusive).
-   Added an icon for sub-tabs of content type `SubChunkPrefix`.
-   Added an icon for sub-tabs of content type `LegacyTerrain`.
-   Added an icon for sub-tabs of content type `LegacyBlockExtraData`.
-   Added the "Show World Storage Versions on World List" option to the "General" settings section.
-   Added the "Enable Performance Graphs" option to the "Debug" settings section. When enabled, you can show FPS, event loop lag, and frame callback delay performance graphs with `Ctrl+F3+2`, `Ctrl+F3+3`, and `Ctrl+F3+4` respectively (or Command instead of Ctrl on macOS).
-   Players from `level.dat`, `player.dat`, and `players/<PlayerID>.dat` are now shown in the "Players" left sidebar tab.
-   The "Players" left sidebar tab is now accessible on worlds that don't have a LevelDB (`db` folder).
-   The "View Files" left sidebar tab is now accessible on worlds that don't have a LevelDB (`db` folder).
-   The 2D world map can now render chunks from `chunks.dat`.
-   The 2D world map can determine the world border from `chunks.dat` is the world doesn't have a LevelDB (`db` folder).
-   Added an `Open chunks.dat entry` context menu option to the 2D world map. It is only visible when `chunks.dat` is present.
-   Portals on the 2D world map can now be clicked on to see details about them.
-   Added hover and active tints to the refresh world list button on the start screen.
-   Added focus tints to many buttons throughout the app so it is now possible to see if a button is focused with tab.
-   The Show Grid Lines option in the 2D world map has been changed from a toggle to having an "Always", "With Threshold", and "Never" option. The "With Threshold" option allows you to specify a threshold at which the grid lines are shown. Ehen the zoom level is at or above that threshold the grid lines are shown.
-   Added a `Delete Pack From World Files` context menu option to the "Packs" tab to allow deleting packs stored in the world files.
-   Added ALT text for world icons on the world selection menu so that if a world has an invalid image, it won't display the entire hover info where the icon should be.
-   You can now middle click or alt+click on a world in the world selection menu to open the world in the background without switching to the tab.
-   Added an `Open in Background` context menu option to the worlds on the world selection menu that opens the world without switching to the tab.
-   Added a custom icon for the "NBT File" option in the add tab popup menu.
-   NBT File tabs now have icons.
-   The world hover info in the world selection menu can now read the play time for worlds from versions before Pocket Edition v0.11.0 Alpha.
-   Added the minimum compatible client version to the world hover info in the world selection menu.
-   Added the storage version to the world hover info in the world selection menu.
-   Added the generator type to the world hover info in the world selection menu.
-   Added wildcard syntax support to the `type` query in the "View Files" left sidebar tab.
-   Added a `typesgroup` query to the "View Files" left sidebar tab.
-   Made the display value getters for the "Spawn" and "Spawn (Compact)" columns in the "Players" left sidebar tab a lot more robust.
-   The "Location" and "Spawn" columns in the "Players" left sidebar tab can now show China Edition dev dimension names (dm3-dm20) instead of their numeric IDs (if at least one China Edition dev dimension is present on the world).
-   Added a "Locked" column to the "Maps" left sidebar tab.
-   Added the Temp Folder line to the "Tab" debug overlay.
-   Added the Window ID line to the "Tab" debug overlay, it is only visible when no tab is active.
-   The Tab ID line of the "Tab" debug overlay now includes the window ID in the format `<WindowID>-<TabID>` instead of just the tab ID.
-   Added support for `format_version` `2` to the `StructureTemplate` NBT schema.
-   The following content types now have JSON schemas in the Prismarine-NBT editor:
    -   `Villages`
-   The "Packs" left sidebar tab can now detect resource and behavior packs that are stored outside of the world files for Minecraft China Edition.
-   Added a warning about increased world selector loading times and increased disk usage while loading the world list to the hover info of the "Show World Sizes on World List" setting.
-   The sub-tabs and active sub-tab of a tab are now preserved when using the `Reload Tab` context menu option.
-   If a world does not have a `lastOpenedWithVersion` field in `level.dat`, the world selection menu will now display the possible version range of the world based on the `StorageVersion` field of `level.dat` instead of `null`, if the `StorageVersion` field is missing it will still display `null`.
-   The reload world list button now flashes red if a fatal error occurrs while reloading the world list.
-   Added a better screen for when the "Repair Forced World Corruption" tab does not detect any forced world corruption.
-   Added an "x" button to the tab bar (it is only visible while in settings). It goes to the start screen.
-   Added an "Open..." button to the start screen (it appears as a "+" on the mobile friendly layout).
-   Added a "Settings" button to the start screen (it appears as a config icon on the mobile friendly layout).
-   Added an "Advanced..." option placeholder to the add tab popup menu (it is currently not functional).
-   The show/hide left sidebar button on the tab bar can now show/hide the left sidebar of settings. The regular tab and settings left sidebars use independent visibility states.
-   Added a new polished error screen for when the LevelDB is corrupted.
-   Added hover text to the "+" button on the tab bar.
-   The paths of tabs are now included in their hover text.

## Changes

-   Many major NBT schema fixes and improvements, see the [`mcbe-leveldb` changelog](https://github.com/8Crafter-Studios/mcbe-leveldb/blob/main/Changelog.md) for more details (v1.0.0-beta.37 used v1.23.0 of `mcbe-leveldb`, this version uses v1.26.1).
-   The `LegacyOverworld`, `LegacyNether`, and `LegacyTheEnd` content types have been renamed to `LegacyOverworldStructures`, `LegacyNetherStructures`, and `LegacyTheEndStructures` respectively.
-   The `LegacyDimension` content type group has been renamed to `LegacyDimensionStructures`.
-   The app no longer copies the `resource_packs`, `behavior_packs`, or `.git` folders of worlds when they are opened, and when saving it does not delete them (before it would delete them to replace them with the copied version from the temp folder). This will fix an issue where world with large resource packs, behavior packs, or git repositories would take a very long time to open or save ([#63](https://github.com/8Crafter-Studios/Bedrock-World-Editor/issues/63)).
-   Made the display value getters for the "Spawn" and "Spawn (Compact)" columns in the "Players" left sidebar tab a lot more robust.
-   The scroll position of the debug overlays is now preserved when switching debug overlay modes.
-   The scroll position of the debug overlays now restores the previous scroll position if the maximum scroll decreases below the set scroll position and then increases again, instead of the scroll position staying at the smaller scroll position (if the user did not attempt to scroll the debug overlay in that time).
-   The debug overlays now use a modified version of the Minecraft Seven v2 font (called Minecraft Seven v2B) instead of the Mojangles font, which is much more accurate to the actual Minecraft font.
-   The left sidebar tabs now have a different highlight for when a sub-tab that is accessible through that left sidebar tab is active compared to when that left sidebar tab itself is directly active.
-   The window numbers in the select open tab dialog now use the index in the list of non-dialog app windows, rather than the window ID number (the window ID number is still displayed in parentheses after the window number).
-   On macOS, the keyboard shortcut to save the current tab has been switched from CTRL+S to CMD+S.
-   If the dimensions of entities in the "Entities" left sidebar tab cannot be displayed because the world is too large so it isn't checking it to improve performance, the dimension will now be shown as `Dimension Unavailable` instead of `Unknown Dimension`.
-   When a sub-tab's associated file is missing (for file sub-tabs), it now has the same special error screen that LevelDB entry sub-tabs have when their associated LevelDB key is missing.
-   The `Open LevelDB entry...` submenu of the context menu of the 2D world map is now hidden when the world doesn't have a LevelDB (`db` folder).
-   All dimensions other than the Overworld are now hidden from the dimension selector on the 2D world map when `chunks.dat` is present and the world doesn't have a LevelDB (`db` folder).
-   The reload world list button is now disabled after clicking it until the world list has finished reloading.
-   Major overhaul of how the unsaved tabs system works, it should now be much less buggy. It now differentiates between unsaved changes in a sub-tab that have not been written to the copy of the world files, and unsaved changes that have.
-   Added an error message when the `Delete LevelDB Entry` context menu option of the "Maps", "Ticks", and "View Files" left sidebar tabs fails to delete the LevelDB entry.
-   The `minecraft:` prefix is no longer required for vanilla entities for the `typeid` search query in the "Entities" left sidebar tab.
-   The "+" button is now hidden from the tab bar when the active tab is a special screen (such as the loading screen, settings, or the start screen).
-   The show/hide left sidebar button is now hidden from the tab bar when the active tab does not have a left sidebar.
-   The widget overlay bars are now scrollable.
-   Windows jump list icons that have a source image smaller than 256x256 are now scaled up with nearest neighbor scaling.
-   The window base background color is now `hsl(0, 0%, 7%)` instead of `#fff`.

## Removals

-   Removed the "Short Array" add tag button from the Node editor as there is no short array type in NBT.

## Fixes

-   Fixed a bug where if `level.dat` was editied, it would always set the `StorageVersion` in the file header to `10` instead of using the one in the `StorageVersion` field of the NBT.
-   A world with a missing last played time will no longer cause the world list to crash and show no worlds in the list.
-   Fixed a bug where clicking the app icon in the mobile friendly start screen did not refresh the world list.
-   The `Activate Pack`, `Deactivate Pack`, and `Delete Pack From History` context menu options in the "Packs" tab are now hidden in read-only mode.
-   Fixed a typo in the direct mode warning message.
-   Fixed a bug where a scroll bar was sometimes visible on the top left hover info overlay in the 2D world map.
-   Fixed a bug where the "Nether Chunk" and "Nether Coordinates" in the top left hover info overlay in the 2D world map were not shown when the `NetherScale` field was not present in the `level.dat` file.
-   Fixed a bug where the order of pinned sub-tabs did not automatically save when a pinned sub-tab was moved.
-   Fixed a bug where the last active pinned sub-tab did not automatically save its active state.
-   Fixed a bug where the height range on some old worlds was not detected in some old worlds.
-   Non-LevelDB content types are no longer shown in the "Cached DB Keys" list in the "Tab" debug overlay.
-   Unset player spawn points are now properly detected as such in Minecraft versions prior to beta 1.16.0.57.
-   The dimension of player spawn points are now properly detected in Minecraft versions prior to beta 1.16.0.57.
-   Fixed a bug where sometimes a character in the debug overlay would randomly be thick.
-   The add tab popup menu is now properly positioned below the add tab button when the button is offset downwards due to wrapping from tabs.
-   Fixed a bug where the lock icon on read-only tabs and sub-tabs would cause the height of the tab bar to get slightly larger.
-   The app no longer creates a LevelDB if the world doesn't have one.
-   If a world does not have the `MultiplayerGameIntent` in `level.dat`, the hover info for that world in the world selction menu will now display it as "Multiplayer" instead of "Singleplayer".
-   Closing a tab that is not the active tab no longer switches your active tab.
-   When reloading a tab, it no longer becomes the active tab after reloading if it was not the active tab prior to reloading.
-   Fixed a bug where the "Show more" button could sometimes get stuck indefinitely on "Loading...".
-   The `Favorite` context menu option of tabs in the tab bar is now also visible for worlds in isolated, extra, and extra isolated world folder locations, instead of only the main world folder locations list.
-   Fixed a bug where negated `type` queries caused the content type check to be skipped entirely.
-   Fixed bugs where some loading screens were positioned at the top of the screen rather than the center and needed to be scrolled to have their message visible.
-   Saving a file sub-tab that has unsaved changes no longer maks the parent tab as not having unsaved changes in copy until save mode if that file was the only thing modified.
-   Discarding the changes of a file sub-tab no longer marks the parent tab as not having unsaved changes in copy until save mode when the file the file has unsaved changes written to disk in the copy of the files and that file was the only thing modified.
-   Fixed a bug where portals on the 2D world map were offset 7.5 blocks to the right and down from their actual position in the world.
-   The keys in the `SubChunkPrefix` submenu of the `Open LevelDB entry...` submenu of the context menu of the 2D world map are now sorted in ascending order by their subchunk prefix.
-   The arrow in the chunk block coordinate ranges in the context menu of the 2D world map now uses a different unicode character for the dash in order for it to be properly aligned with the greater than sign.
-   Fixed a bug where the "Tab" debug overlay would always say `closed (encrypted)` when the LevelDB was closed, even if it wasn't encrypted and there wasn't an error.
-   Fixed a bug where the out of storage popup did not appear when opening a world via the context menu.
-   Fixed a bug where closing the last tab while on the world selection menu did not hide the tab bar.
-   Fixed an error that could appear in the console when moving tabs or sub-tabs.
-   Fixed a bug where worlds that don't have a thumbnail would fallback to the app icon instead of the default world thumbnail in the Windows jump list upon opening the app, and would be like that until a tab was opened.
-   Fixed the `locked` query of the "Maps" left sidebar tab.
-   Fixed the "New Window" task option in the Windows task bar.
-   Miscellaneous typo fixes.

## Performance Improvements

-   Major world list loading time improvements.
-   The world folder location detection is now asynchronous, allowing for faster world list loading and preventing the app from freezing while the world list is loading.
-   World thumbnails in the world list are now fetched asynchronously, allowing for faster world list loading and preventing the app from freezing while the world list is loading.
-   The initial loading of tabs now uses asynchronous file system operations rather than synchronous ones, allowing for faster tab loading and preventing the app from freezing while tabs are loading.
-   The tab bar no longer causes a small stutter upon rendering.
-   Fixed severe lag spikes while scrolling the world list in some cases.
-   Fixed severe lag spikes while scrolling the Node editor in some cases.
-   Fixed a major lag spike when opening tabs on Windows by making the jump list item icons be written to disk asynchronously and massively optimizing the creation of those icons.
-   Major performance improvements to the initial rendering of nodes in the Node editor.
-   Miscellaneous minor performance improvements.

# v1.0.0-beta.37

## Critical Fixes

-   Fixed bugs where many UI elements would fail to trigger their cleanup handlers upon unrendering in some cases. These bugs caused many issues, including the 2D world map sometimes leaving behind a permanent invisible copy that causes the same performance impact as if it was on screen, even after closing the tab, until the app was restarted.
-   Fixed a bug where on macOS Retina displays or when the window's zoom level was not 100%, the rendered 2D world map would be an incorrect size.

## Additions

-   Added validation to numeric inputs in the settings menu.
-   Added the "Automatic Updates" option to the "General" settings section.
-   Added the "Disable Frame Rate Limit" option to the "General" settings section.
-   Added 15 new settings to the "Advanced" settings section in the new "2D World Map" subsection:
    -   Show Chunk Deletion Warnings
    -   Check Cached DB Keys for Biome Data Keys if Available
    -   Use Data3D Heightmap for Surface Biome Position
    -   Use Grass Tint Color Instead of Biome Color for Old Chunk Formats
    -   Minimum Map Scale
    -   Maximum Map Scale
    -   Default Map Scale
    -   Map Go to Position Animation Duration
    -   Height Map Mode
    -   Height Map Difference Mode Strength
    -   Height Map Difference Mode Minimum Tint
    -   Height Map Difference Mode Maximum Tint
    -   Max Parallel Chunk Deletions
    -   Parallelize Chunk Loading
    -   Max Parallel Loading Chunks
-   Added the "Show Native FPS Counter" option to the "Debug" settings section.
-   Added the Last FPS line to the "Basic" debug overlay.
-   The FPS line on the "Top" and "Basic" debug overlays now only updates once a second.

## Changes

-   Chunks in the 2D world map now try loading on a 4ms interval rather than once per frame to reduce the amount that chunk loading slows down when the FPS drops.
-   This minimum zoom of the 2D world map is now decreases based on the device pixel ratio.
-   This maximum zoom of the 2D world map is now increases based on the device pixel ratio.

## Fixes

-   When a new column of chunks is moved into view in the 2D world map, it no longer renders all the chunks in that column as if they do not exist for a split second before they start loading, and instead shows them with the loading pending animation (the gray fade).

## Performance Improvements

-   Extreme performance improvements to the 2D world map, in some cases the FPS is over 10x higher than before.
-   Zooming in really far in the 2D world map no longer causes a lot of lag.
-   Zooming out really far in the 2D world map now is much less laggy than before.

# v1.0.0-beta.36

## Additions

-   Added the FPS to the "Top" and "Basic" debug overlays.
-   Added a "Delete Chunks in Range" button to the 2D world map.

## Removals

-   Removed the FPS line from the 2D world map's top right overlay info HUD, as it was hurting performance by causing double frame rendering. You can see the FPS in the "Top" or "Basic" debug overlays instead.

## Fixes

-   Fixed a bug where the 2D world map would not render frames while the FPS (when rounded) was not changing.

## Performance Improvements

-   Frames are no longer rendered twice on the 2D world map while zooming or panning, resulting in a 2x FPS improvement.
-   Major speed boost to the entire app. LevelDB searches, 2D world map chunk loading, world loading, and a lot of other stuff will now be much faster.
-   The "Basic" debug overlay no longer causes a slight performance hit when active while resizing the window.
-   Minor performance improvements to the "Top" and "Basic" debug overlays.

# v1.0.0-beta.35

## Critical Fixes

-   Fixed an issue where pasting in editors that used Monaco Editor did not work ([#1](https://github.com/8Crafter-Studios/Bedrock-World-Editor/issues/1)).
-   Fixed many issues where the parser and serializer for the `SubChunkPrefix` content type did not work properly in certain situations.
-   Fixed a bug where nested lists could crash the Node editor.

## Additions

-   Added an integration with the [Lily's Money](https://www.curseforge.com/minecraft-bedrock/scripts/lilys-money) add-on.
-   The add tag buttons in the Node editor are now functional ([#2](https://github.com/8Crafter-Studios/Bedrock-World-Editor/issues/2)).
-   Added the paths to the world folder locations for the Minecraft Education Edition desktop version to the config.
-   Added the paths to the world folder locations for Minecraft Education Edition on macOS to the config.
-   Added paths to the extra world folder locations for Minecraft Education Edition, Minecraft Education Edition Preview, and the desktop version of Minecraft Education Edition, that are inside of mounted Windows volumes, to the config.
-   Added the Current Tick and Tick Count columns to the "Ticks" tab ([#65](https://github.com/8Crafter-Studios/Bedrock-World-Editor/issues/65)).
-   Added a `currenttick` search query to the "Ticks" tab ([#65](https://github.com/8Crafter-Studios/Bedrock-World-Editor/issues/65)).
-   The "Create LevelDB Entry" button in sub-tabs now properly reloads the data of the sub-tab after creating the LevelDB entry.
-   The "Create LevelDB Entry" button in sub-tabs now attemps to use a default value based on the content type for the new LevelDB entry, rather than an empty NBT object or empty data.
-   When the associated LevelDB key for a `Map` sub-tab does not exist, there is now a "Create LevelDB Entry" button.
-   Added validation to insure the JSON in the Prismarine-NBT editor is valid Prismarine-NBT, this should fix the issue where after leaving invalid data in the editor and switching tabs or modes, the tab can go blank until you close and reopen it.
-   The state of the Prismarine-NBT and SNBT editors now persists across tab and mode switches (meaning undo history, scroll position, search, selection, etc. are preserved when you switch tabs or modes and then switch back).
-   The start screen is now mobile/small window friendly.
-   The app's left sidebar now can be hidden on smaller screens to make the app mobile/small window friendly.
-   Added outline animations to the Node editor for key and value validation errors:
    -   When there is invalid input in the Node editor, there is now a short red fading outline animation around the displayed value.
    -   When renaming a property in the Node editor fails due to a property already existing with the name, there is now a unique red then purple fading outline animation around the displayed value.
    -   When an internal error occurs in the Node editor, there is now a 3.2 second red and yellow fading outline animation around the displayed value.
    -   When there is a warning in the Node editor, there is now a short yellow fading outline animation around the displayed value.
-   Added the newer polished error screen for data loading/parsing errors to hex editor sub-tabs. Unlike with the other editors, the open in raw mode button is replaced with a report bug button.
-   The "World" tab now has an error screen for when the LevelDB was unable to be opened, instead of just showing error textures for every chunk.
-   Added an error screen to the "Repair Forced World Corruption" tab.
-   The contents of keys with the following data types can now have their contents searched in the "View Files" tab:
    -   `UTF-8`
    -   `SNBT`
    -   `binary`
    -   `binaryPlainText`
    -   `JSON`
    -   `hex`
    -   `custom/SNBT`
-   An error message now appears below the search bar on the "View Files" tab when an invalid NBT query is provided, like it does on other tabs.
-   Added Async Mode to the "Ticks" tab ([#57](https://github.com/8Crafter-Studios/Bedrock-World-Editor/issues/57)).
-   Added Async Mode to the "Ticking Areas" tab ([#57](https://github.com/8Crafter-Studios/Bedrock-World-Editor/issues/57)).
-   Added Async Mode to the "Structures" tab ([#57](https://github.com/8Crafter-Studios/Bedrock-World-Editor/issues/57)).
-   The `~local_player.Editor` LevelDB key is now detected as the `Player` content type.

## Changes

-   Pressing `ALT` no longer focuses/unfocuses the menu bar.
-   When the app recovers from a crash, it now closes and reopens the window, this fixes an issue where after a crash, the menu bar and many keybinds would not work.
-   The `SubChunkPrefixLayer` NBT schema and the `layers` field of the `SubChunkPrefix` content type no longer include a `storageVersion` field.
-   Special characters in the Node editor are now escaped, both in the text boxes and when displayed.
-   Improved input validation in the Node editor.
-   Minor table footer redesign.
-   When there are no entries in a tab or tab section, the first page number in the page navigation footer of the table will now be `0` instead of `1`.
-   When the active sub-tab's content type is `Entity`, the "Entities" left sidebar tab now renders as active.
-   When the active sub-tab's content type is any of the following, the "World" left sidebar tab now renders as active:
    -   `Data3D`
    -   `Version`
    -   `Data2D`
    -   `Data2DLegacy`
    -   `LegacyTerrain`
    -   `LegacyBlockExtraData`
    -   `BiomeState`
    -   `FinalizedState`
    -   `ConversionData`
    -   `BorderBlocks`
    -   `HardcodedSpawners`
    -   `Checksums`
    -   `GenerationSeed`
    -   `GeneratedPreCavesAndCliffsBlending`
    -   `BlendingBiomeHeight`
    -   `MetaDataHash`
    -   `BlendingData`
    -   `ActorDigestVersion`
    -   `LegacyVersion`
    -   `AABBVolumes`
    -   `Digest`
-   When the active sub-tab's content type is any of the following, the "Villages" left sidebar tab now renders as active:
    -   `VillageDwellers`
    -   `VillageInfo`
    -   `VillagePOI`
    -   `VillagePlayers`
    -   `VillageRaid`
    -   `MVillages`
    -   `Villages`
-   The search entry data loading screen for the "View Files" tab now says "Reading LevelDB entry data #/#..." instead of "Reading NBT data #/#..." when a query that searches non-NBT data is provided.
-   Improved error stringification throughout the app.

## Fixes

-   Fixed a bug where CTRL+S did not work while the Prismarine-NBT, SNBT, or text editor was focused.
-   Fixed an issue where deleting chunks in the 2D world map did not mark the tab as unsaved ([#52](https://github.com/8Crafter-Studios/Bedrock-World-Editor/issues/52)).
-   Many major NBT schema fixes, see the `mcbe-leveldb` changelog for more details (v1.0.0-beta.34 used v1.20.1 of `mcbe-leveldb`, this version uses v1.23.0).
-   The NBT schema for entity entries in the `Entity` content type now no longer has an `internalComponents` field.
-   Fixed an issue where there were many random useless `"name": ""` entries in the Prismarine-NBT editor.
-   The Node editor now renders entries of lists of type `"end"` correctly.
-   When deleting list entries in the Node editor, it now correctly splices the entries out of the array, instead of replacing them with empty entries.
-   When hitting the `Enter` key while editing a key or value in the Node editor when the key or value has not been changed, it now correctly exits editing the key or value.
-   Property keys that are an empty string `""` in the Node editor are no longer unable to be rendered or edited.
-   The propery key text box in the Node editor now correctly always uses the `"text"` input mode.
-   Values of type `"end"` in the Node editor are now unable to be edited.
-   Keys and values in the Node editor now have a minimum amount of space that they take up, so that it is possible to select them if their value is an empty string `""`.
-   When double-clicking a key or value in the Node editor to start editing it, the text box is now automatically focused.
-   When double-clicking elsewhere to stop editing a key or value in the Node editor, the text box is now automatically updated to the correct width once its value is reset.
-   Many miscellaneous minor fixes for the Node editor.
-   Switching modes on sub-tabs where the associated LevelDB key is missing no longer causes errors ([#53](https://github.com/8Crafter-Studios/Bedrock-World-Editor/issues/53)).
-   The open in raw mode buttons no longer fail to work if an error occurs while trying to load the data as binary.
-   Fixed a bug where on really old worlds that don't have the `NetherScale` field in the `level.dat` file, the "World" tab acted as if the Nether scale could not be determined, instead of assuming it to be `8`.
-   Fixed a bug where the validation for the Prismarine-NBT editor to prevent errors when converting it to SNBT did not work properly.
-   Fixed a race condition in the `Save & Close Others` tab context menu option.
-   Fixed many minor miscellaneous race conditions.
-   Fixed a bug where the `Close Others` tab context menu option would miss some tabs in many cases.
-   Major fixes the the content type suggestions for the `type` search filter of the "View Files" tab.
-   Fixed a bug where when exporting sub-tabs with a data type of `ASCII` as plain text, it would write with `utf-8` encoding instead of `ascii` encoding.
-   Fixed a bug where when exporting sub-tabs with a data type of `binaryPlainText` as plain text, it would write with `utf-8` encoding instead of `binary` encoding.
-   Fixed a bug where the error dialogs for opening files with the app would display the path as `[object Object]` instead of the actual path.
-   Fixed a bug where the contents of entries with a data type of `NBT` or `custom/JSONNBT` could not be searched with the `contents` query in the "View Files" tab.
-   Fixed a bug where if a search in the "View Files" tab that did not include an `nbt` or `contents` query was performed prior to performing a search with an `nbt` or `contents` query, without switching off of the tab in between the two searches, the NBT data for the entries would not be loaded, resulting in the `nbt` or `contents` query not matching any NBT search results.
-   Fixed a bug where the "Maps" tab would crash if an entry with invalid data was present while in Async Mode.
-   Fixed a bug where the "Entities" tab would crash if an entry with invalid data was present while in Async Mode.
-   Fixed a bug where the app's URI protocol was not functional for any purpose other than opening the app on Windows ([#66](https://github.com/8Crafter-Studios/Bedrock-World-Editor/issues/66)).
-   Fixed a bug where the units for the system and process uptime in the "Basic" debug overlay were rounded instead of floored, resulting in inaccurate values.
-   Fixed a bug where you could drag the "See more..." links in the search syntax help menu.

## Performance Improvements

-   Minor optimizations to the loading times of the "Players" tab.
-   Minor performance improvements.
-   Major load time improvements to the "View Files" tab, as it no longer unnecessarily reads and parses the data of all entries with a data type of `ascii` or `int` during the initial load.
-   Improved the loading times of the "Ticks" tab by removing an unnecessary sort operation on the list of pending tick keys.
-   The "Ticking Areas" tab now no longer unnecessarily loads the dynamic properties data.
-   The "Structures" tab now no longer unnecessarily loads the dynamic properties data.
-   The "View Files" tab now no longer unnecessarily loads the dynamic properties data.
-   The "Entities" tab now no longer unnecessarily loads the dynamic properties data.

# v1.0.0-beta.34

## Critical Fixes

-   Fixed an issue where when editing an `ActorPrefix` LevelDB entry, the `StorageKey` property could become corrupted if it contained certain byte values, as that property uses a binary-encoded string and it was being decoded as a UTF-8 string. This issue caused entities to duplicate when the world is loaded but also never actually load in the world, and they would show up as in "Unknown Dimension" in the "Entities" tab. That property is now parsed and written as a binary-encoded string rather than UTF-8.
-   Fixed an issue where the human-friendly versions of the `Digest` LevelDB keys always said that the key was for the Overworld, even if the key was for a different dimension.
-   Fixed an issue where entities that were in dimensions other than the Overworld would show up as in "Unknown Dimension" in the "Entities" tab.

## Additions

-   Added the "Packs" tab.
-   Added the Settings context menu to the 2D world map.
-   Added and option for setting whether the Heightmap is rendered by default on the 2D world map.
-   Added an option for toggling the chunk grid lines on the 2D world map.
-   Added and option for setting whether the chunk grid lines are rendered by default on the 2D world map.
-   Added full support to the 2D world map for regular and old world types that were used with the Caves & Cliffs experimental toggle or any of the 1.18.0 betas, or any combination thereof.
-   Added a "Replace Image (Pixelated)" option to the map editor, it is the same as "Replace Image" except it uses nearest neighbor scaling.
-   Added an "Overlay Image" option to the map editor, this option is the same as the "Replace Image" option's old behavior, where it draws the image on top of the existing map image.
-   Added an "Overlay Image (Pixelated)" option to the map editor, it is the same as "Overlay Image" except it uses nearest neighbor scaling.
-   LevelDB entries in the "Maps" tab now have a context menu with an option to delete them. The context menu also has options for copying the value of the table cell that was right clicked, with multiple format options depending on the column the cell was in.
-   The "Open LevelDB entry..." submenu of the context menu of the 2D world map now can show the `Digest` key associated with the chunk if it exists.
-   Documented the following properties of the `ActorPrefix` NBT schema:
    -   `internalComponents`
    -   `internalComponents.EntityStorageKeyComponent`
    -   `internalComponents.EntityStorageKeyComponent.StorageKey`

## Changes

-   Moved the Heightmap option of the 2D world map to the Settings context menu instead of the Overlays context menu.
-   The Nether portals overlay is now enabled by default on the 2D world map.

## Fixes

-   Fixed small seams that could sometimes appear in bewteen chunks on the 2D world map.
-   The "Replace Image" option of the map editor now correctly clears the existing map image before drawing the selected image onto the map.
-   The zoom buttons on the 2D world map now keep the map centered on the same position.

## Performance Improvements

-   The "Maps" tab now no longer unnecessarily loads the dynamic properties data.

# v1.0.0-beta.33

## Critical Fixes

-   Fixed a bug where when applying biomes changes for the WorldEdit Bedrock integration, it could sometimes create corrupted chunks that would cause the world to crash.

## Additions

-   Added a button to the WorldEdit Bedrock integration menu to repair all chunks corrupted by applying biome changes, the repair does preserve those biome changes.
-   Added the "World" tab. This tab contains a 2D world map/editor.
-   The "New RandomTicks Entry" and "New PendingTicks Entry" buttons on the "Ticks" tab now allow you to create entries in custom dimensions.
-   The saving world popup window now showsw the current number of files that have been copied and the current file that is being copied.

## Changes

-   The app now reads the world name from `level.dat` or `level.dat_old` first and uses the name from `levelname.txt` only if it can't read from the `level.dat` or `level.dat_old` file, rather than the other way around.

# v1.0.0-beta.32

## Critical Fixes

-   Fixed a bug where the parser for the `Data3D` content type did not work when there were subchunks with storage types of `3`, `5`, or `6`.
-   Fixed a bug where the serializer for the `Data3D` content type could not write storage types of `3`, `5`, or `6`, and instead rounded them up to the nearest storage type it supported, which may or may not have caused crashes in some Minecraft worlds.
-   Fixed a bug where the content type for the following content types in some older worlds where the dimension was not part of the key could not be determined:
    -   `VillagePOI`
    -   `VillageInfo`
    -   `VillageDwellers`
    -   `VillagePlayers`
    -   `VillageRaid`

## Breaking Changes

-   The `dirty_columns` field of the `LegacyTerrain` NBT schema and parser/serializer has been renamed to `height_map`.
-   The `Data2D` NBT schema and parser/serializer now includes a `version` field.

## Additions

-   Added autocomplete/validation for general item tags and enchantments to items.
-   Added biome definitions for the Sulfur Caves and Dappled Forest.
-   Added support for the newer `Data2D` format version used in modern Minecraft versions which uses 16-bit little-endian integers for biome IDs instead of 8-bit integers.
-   Added an icon for sub-tabs of content type `ActorDigestVersion`.
-   Added an icon for sub-tabs of content type `Checksums`.
-   Added an icon for sub-tabs of content type `Digest`.
-   Added an icon for sub-tabs of content type `Entity`.
-   Added an icon for sub-tabs of content type `FlatWorldLayers`.
-   Added an icon for sub-tabs of content type `PositionTrackingDB`.
-   Added an icon for sub-tabs of content type `PositionTrackingLastId`.
-   Added an icon for sub-tabs of content type `RandomTicks`.
-   Added an icon for sub-tabs of content type `RealmsStoriesData`.

## Changes

-   Changed the icon for sub-tabs of content type `HardcodedSpawners` to have a cobweb on it, to distinguish it from the icon for sub-tabs of content type `AABBVolumes`.

## Fixes

-   Fixed a bug where there was no autocomplete/validation for many properties of the `Player` content type.
-   Fixed a bug where many properties of NBT schemas that were items did not have a reference to the `Item_ItemStack` NBT schema.
-   Many schema fixes.
-   Fixed a bug where tabs in the tab bars could not be dragged to rows below the first row.
-   Fixed a bug where the add tab popup menu was rendered below some elements.
-   Fixed a bug where the "Entities" left sidebar tab would show an error if there was corrupted or invalid `Digest` data.

# v1.0.0-beta.31

## Additions

-   Added support for automatic updates to macOS.
-   There is now a prompt to enable/disable automatic updates (on supported operating systems) (the prompt only appears once).
-   The `Help > Check for Updates...` menu bar item is now functional (on supported operating systems).
-   Added the hex editor.
-   All content types can now be edited in raw mode in the hex editor (except for ones that would open in the plain text editor, this will be fixed later).
-   Added a Clear Entries button to the "View Files" tab. This button deletes ALL entries from the LevelDB. When there is a search query, then the button only deletes the search results from the LevelDB rather than everything.
-   Added a placeholder New Entry button to the "View Files" tab. The button is disabled and does not work as it is a placeholder.
-   Added a `Reload Tab` context menu option to sub-tabs that do not have unsaved changes. This option behaves the same as the `Reset Tab` option (which appears when there are unsaved changes).
-   Added a new polished error screen for data loading/parsing errors in sub-tabs, which includes a button to reopen the editor in raw mode, which should allow for bypassing the error.
-   Added an icon for sub-tabs of content type `AABBVolumes`.
-   Added an icon for sub-tabs of content type `BorderBlocks`.
-   Added an icon for sub-tabs of content type `DynamicProperties`.
-   Added an icon for sub-tabs of content type `ForcedWorldCorruption`.
-   Added an icon for sub-tabs of content type `GenerationSeed`.
-   Added an icon for sub-tabs of content type `HardcodedSpawners`.
-   Added a new polished error screen for when the LevelDB throws an error when being opened.
-   Added a new polished error screen for when the LevelDB is encrypted.
-   Added support for the [Bedrock World Editor - Player Name Saver](https://github.com/8Crafter-Studios/BWE-Player-Name-Saver/releases/latest) behavior pack for detecting player's names.
-   Reworked the search system for the Raw mode of the "Players" tab, it now has multiple search modes: `grouped`, `client`, and `server`. `grouped` search mode is not implemented yet so the option for it is disabled.
-   Added 3 new search queries to the "Players" tab: `msa_id`, `self_signed_id`, and `server_id`.
-   You can now close tabs and sub-tabs by middle clicking them.
-   The context menu for entries in the "View Files" tab now has options for copying the value of the table cell that was right clicked, with multiple format options depending on the column the cell was in.
-   The following content types now have JSON schemas in the Prismarine-NBT editor:
    -   `BorderBlocks`
    -   `HardcodedSpawners`
    -   `CustomDimension`
    -   `DimensionNameIdTable`
    -   `WorldClocks`
    -   `AABBVolumes`
    -   `BiomeState`
-   Added the paths to the world folder locations for the Minecraft Education Edition and Minecraft Education Edition Preview to the config.

## Changes

-   The "Repair Force World Corruption" button now appears and disappears automatically when the forced world corruption is repaired or applied.
-   Sub-tab icons are now rendered pixelated.
-   Icons in many UI elements are now rendered pixelated.

## Fixes

-   The `Reset Tab` context menu option on sub-tabs now correctly reloads the sub-tab.
-   The following tab no longer throw an error and fail to load when there is an entry with invalid or corrupted data.
    -   Maps
    -   Structures
    -   Entities
    -   Players
    -   Ticking Areas
    -   Ticks
-   Miscellaneous graphical fixes in light mode.
-   Fixed a crash that could occur when closing the active tab in some cases.
-   Miscellaneous typo fixes.
-   The Client ID column of the Server section of the Raw mode of the "Players" tab now shows all associated client IDs instead of only the last one.

# v1.0.0-beta.30

## Critical Fixes

-   Fixed a crash that could occur when the user's locale is not United States English.

# v1.0.0-beta.29

## Critical Fixes

-   Fixed a crash when Windows username contains non-Latin characters ([#32](https://github.com/8Crafter-Studios/Bedrock-World-Editor/issues/32)).

## Additions

-   Add support for reading level names of really old MCPE alpha worlds ([#31](https://github.com/8Crafter-Studios/Bedrock-World-Editor/issues/31)).
-   Added support for isolated Minecraft data folders, meaning you can select any folder that contains Minecraft world folders and the app can display them in the world list, even if that folder is not called `worlds` or `minecraftWorlds`.
-   Added an icon next to the version number on worlds in the world selection menu to indicate worlds that are in isolated Minecraft data folders.
-   Added a screen when none of the known Minecraft data folders exist (only appears when none of the 4 different Minecraft data folder categories have any matching existing folders), the screen tells you to go to settings to tell the app where your worlds are, with a button below the message to open the settings menu.
-   Added whether the world is isolated (i.e. in an isolated Minecraft data folder) to the hover text of worlds in the world selection menu.
-   Added 4 new settings to the "General" settings section:
    -   Minecraft Data Folders
    -   Isolated Minecraft Data Folders
    -   Extra Minecraft Data Folders
    -   Extra Isolated Minecraft Data Folders
-   Added the `%tmpdir%` variable to the parsers for Minecraft data folders, which corresponds to the `TMPDIR` environment variable.

## Changes

-   Favorited worlds now always show up, even if they resolve to the same real path as another detected world.
-   When loading the world list, world paths are now normalized to ensure duplicate paths are correctly detected.

## Fixes

-   Fixed a bug where string tags in lists in the tree editor had no value displayed ([#5](https://github.com/8Crafter-Studios/Bedrock-World-Editor/issues/5)).

## Performance Improvements

-   The favorited worlds list is now cached when the world list starts loading, instead of it being read from the file and parsed for every world.

# v1.0.0-beta.28

## Critical Fixes

-   Fixed a bug where the serializer for the `Data3D` content type deleted all empty subchunks, resulting in subchunks that were supposed to have empty subchunks in between them all being moved to the bottom of the world without any empty gaps in between them, and also resulting in chunks with larger subchunk counts having their subchunk counts culled.

## Additions

-   Added paths to the world folder locations for LeviLauncher.
-   Added paths to the extra world folder locations for LeviLauncher inside of mounted Windows volumes.
-   Added support for the `DimensionNameIdTable` content type.
-   Added support for the `CustomDimension` content type.
-   Added an icon for sub-tabs of content type `BiomeIdsTable`.
-   Added an icon for sub-tabs of content type `CustomDimension`.
-   Added an icon for sub-tabs of content type `DimensionNameIdsTable`.
-   Added an icon for sub-tabs of content type `LevelChunkMetaDataDictionary`.
-   Added an icon for sub-tabs of content type `Nether`.
-   Added an icon for sub-tabs of content type `Overworld`.
-   Added an icon for sub-tabs of content type `TheEnd`.
-   Added support for custom dimensions.
-   The app's version now includes a build number.
-   The "Top" debug overlay now includes the app's build number in the version number when running in development mode.
-   The "Basic" debug overlay now includes the app's build number in the version number.
-   The world menu now includes the app's build number in the version number when running in development mode.
-   The `app` version field of the about menu now includes the app's build number, followed by an asterisk when running in development mode.
-   Added custom dimension support when applying biome changes for the WorldEdit Bedrock integration.
-   Added more error types when applying pending biome changes for the WorldEdit Bedrock integration.
-   Added the versions of the `mcbe-leveldb` and `@8crafter/leveldb-zlib` node modules to the about window.
-   Added a copyright string to the about window.
-   Added support for displaying the dimension of entities that are in custom dimensions in the "Entities" tab (it displays the namespaced ID of the dimension in normal mode (or the numeric ID if the corresponding namespaced ID cannot be found) and the numeric ID in compact mode).

### NBT Schemas

-   The `WorldClocks` NBT schema is now complete (aside from documentation).
-   Added examples to the `BiomeOverride` field of the `LevelDat` NBT schema.
-   The boolean properties of the `abilities` field of the `Abilities` NBT schema now have enums.

## Changes

-   The config now stores the build number of the most recent version of the app it was last modified in.

## Fixes

-   When applying biomes changes for the WorldEdit Bedrock integration, biomes can now be set for subchunks with no biome data.
-   When applying biomes changes for the WorldEdit Bedrock integration, biomes can now be set for missing subchunks if they are not out of the bounds defined in the LevelChunkMetaDataDictionary (biomes can still be set for existing subchunks that are out of bounds if they are too far up, if they are below the minimum height then they cannot be set, like before) (worlds which do not have a LevelChunkMetaDataDictionary will not be able to apply changes to missing subchunks).
-   Fixed a bug where you could not export the binary data of sub-tabs that threw an error when parsing their data.

# v1.0.0-beta.27

## Additions

-   Added support for Minecraft world container folders that contain a `worlds` folder instead of a `minecraftWorlds` folder, to allow for BDS support.

# v1.0.0-beta.26

## Additions

-   Added paths to the extra world folder locations for allowing reading worlds from volumes mounted inside the `mounted_volumes` folder inside of the app's data folder. This includes all the same locations inside of the mounted volumes as volumes mounted inside of `/Volumes`.
-   Added paths to the world folder locations for UWP Minecraft and Minecraft Preview inside of mounted Windows volumes.

## Fixes

-   Refreshing the world list now respects whether you have clicked the "Show more" button.

# v1.0.0-beta.25

## Additions

-   Added the paths to the world folder locations for Minecraft and Minecraft Preview running through a virtual machine on macOS with the virtual machine's C drive mounted on the host machine to the config. These paths are in the extra category, so they only appear in the world selection menu when you click on "Show more".
-   Added the paths to the world folder locations for Minecraft and Minecraft Preview from an iPhone mounted on macOS or Linux in the `Volumes` folder with ifuse (this works over Wi-Fi too, not just with a cable) (this supports both mounting in documents and container mode). These paths are in the extra category, so they only appear in the world selection menu when you click on "Show more". iPhones can also have their Minecraft documents folders mounted on Windows and Linux, but for Windows you will need to manually add the mounting paths to the config. A tutorial on how to mount the worlds can be found [here](Editing_iOS_Worlds.md).

## Changes

-   The "Config" debug overlay now does not show if entries in the "Minecraft Data Folders" and "Extra Minecraft Data Folders" sections had any glob matches temporarily, as this was not accurate before, it just went based on index which gave completely wrong results, for now it just shows `[?]` for the status of the entries, this will be fixed in the future.

# v1.0.0-beta.24

## Additions

-   Added a "Recent Worlds" submenu to the dock menu on macOS.
-   Added a "New Window" option to the dock menu on macOS.
-   Added the version the world was created in to the hover text of worlds in the world selection menu.
-   Added an icon next to the version number on worlds in the world selection menu to indicate worlds that can only be seen when using the Bedrock Editor ([#10](https://github.com/8Crafter-Studios/Bedrock-World-Editor/issues/10)).

## Changes

-   The new version popup now trims the release notes to a maximum of 10 lines and 2000 characters.
-   The new version popup now prepends a v to the current version.
-   Made the OS and GPU strings in the "Top" and "Basic" debug overlays cleaner.
-   The CPU string in the "Basic" debug overlay now includes the number of cores.
-   On macOS, the keyboard shortcut to open a new window has been switched from CTRL+N to CMD+N.
-   The version number on the main menu now has an asterisk when running the application in development mode.
-   The version number on the "Top" debug overlay now has an asterisk when running the application in development mode.
-   The process and system uptimes in the "Basic" debug overlay are now formatted as `DD:HH:MM:SS` instead of just seconds.

## Fixes

-   Fixed a bug where on macOS, to see the hover info of a world in the world selection menu, you had to hover over the bottom of the world button.

# v1.0.0-beta.23

## Additions

-   Added Async Mode to several left sidebar tabs. Async mode loads NBT data for entries only when the page containing them is selected or when searching through them. Async mode also only computes the components for the entries that are on the current page. It loads data as needed and unloads it after, this makes the left sidebar tab load faster initially and dramatically reduces memory usage, but makes it slightly slower to switch between pages, and makes searching through entries a lot slower. By default, it is automatically determined whether async mode should be used based on the number of entries in the left sidebar tab and the total number of LevelDB keys in the world. However, Async Mode can also be enabled or disabled manually in the settings, the thresholds for the number of entries and the total number of LevelDB keys can also be changed. Support for this feature will be added to more left sidebar tabs in the future. It is currently supported for the following left sidebar tabs:
    -   Entities
    -   Maps
-   The "Entities" tab now supports reading entities' dimensions from the digests. This will be automatically disabled when there are 100,000 or more Digest LevelDB keys in the world to remove the large delay caused by large numbers of Digest keys when opening the "Entities" tab, this threshold can be changed in the settings.
-   Added 4 new settings to the "Advanced" settings section:
    -   Use Async Mode in Entry Views
    -   Async Mode Entry Threshold
    -   Async Mode Total Key Count Threshold
    -   No Lookup Entity Dimension Digest Key Threshold
-   The following tabs now have more informative loading screens:
    -   Entities
    -   Maps
    -   Players
    -   Structures
    -   Ticking Areas
    -   Ticks
    -   View Files
-   Added a loading message when only some but not all integration actions in an integration menu have loaded.
-   The loading message when no integration actions have finished loading yet now has an animation.
-   Added search filters to the "Maps" tab:
    -   `dimension`
    -   `id`
    -   `parentid`
    -   `locked`
    -   `scale`
-   Added handling for window crashes.
-   Added formatting to large numbers on the "Tab" debug overlay.
-   Added support for the `WorldClocks` content type.
-   Added a popup when opening a world if you don't have enough storage space to open it.
-   Added more detailed memory information to the "Basic" debug overlay.

## Fixes

-   Fixed a bug where entries in the Node editor could not be collapsed after switching tabs or editors ([#24](https://github.com/8Crafter-Studios/Bedrock-World-Editor/issues/24)).
-   Fixed a bug where the expansion state of the top level of the Node editor for data types other than `NBT` was not saved when switching tabs or editors.
-   Fixed a bug where numerical values of `0` in NBT searches would result in the value check being skipped, causing all values to match.
-   Fixed a bug where path-specific NBT searches were validated against all values of ByteArrays, ShortArrays, IntArrays, and LongArrays, even if the paths did not match, resulting in a value match in any of those arrays being counted.
-   Fixed a bug where the displayed memory usage in the debug overlays used RSS size instead of heap size, resulting in incorrect memory usage numbers (where it may say over 100% usage when really it is only 40%).

## Performance Improvements

-   Fixed lag caused by the "Tab" debug overlay on large worlds.
-   Left sidebar tabs now abort loading when you switch to a different tab while the world is still loading the LevelDB keys.
-   Searching in tabs that have a "Searching LevelDB" loading screen is now slightly faster.
-   The "Searching LevelDB" loading screen now formats the entry counts and displays the number of currently found results.

# v1.0.0-beta.22

## Additions

-   Added more error types when applying pending biome changes for the WorldEdit Bedrock integration.
-   Added warning types when applying pending biome changes for the WorldEdit Bedrock integration.
-   When applying pending biome changes for the WorldEdit Bedrock integration, if the LevelChunkMetaDataDictionary is present, but the chunk has no meta data hash, the application will attempt to infer the minimum height of the chunk from the length of the biome subchunk array of the Data3D entry and show a warning if it was able to infer it and an error otherwise. When applying the changes, if any chunkks have this warning, a popup will be shown asking users whether they would like the application to use the inferred minimum height of the chunk to apply the changes to it. This should add support for worlds converted from Java to Bedrock which may not have meta data hashes set for some chunks depending on the converter.

# v1.0.0-beta.21

## Additions

-   Added a "Reload Tab" option to the context menu of tabs to close and re-open the tab, discarding any unsaved changes and reloading the data to use the latest world data.
-   Added a new setting on macOS to set whether the app should automatically quit when all windows are closed (this setting is disabled by default).
-   LevelDB entries in the "View Files" tab now have a context menu with an option to delete them.
    -   NOTE: This feature is currently bugged for the "View Files" tab where it does not correctly refresh the tab to remove the deleted entry from the list, so you will have to switch to another tab and back to the "View Files" tab for it to update properly.
-   Added additional metadata to the RPM and DEB builds.
-   Added the `appCopyright` metadata field.

### NBT Schemas

-   Added the `y_2026_drop_1` property to the `experiments` property of the `LevelDat` NBT schema.

## Fixes

-   Fixed a bug where the export structures feature of the WorldEdit Bedrock integration did not work properly for structures with custom namespaces or structures that fit within a single structure chunk (less than or equal to 64x128x64 blocks in size).
-   Fixed the application name on Linux being "bedrock-world-editor" instead of "Bedrock World Editor".
-   The language service and editor workers for Monaco Editor are now functional in production builds.

### NBT Schemas

-   Fixed many markdown links in the NBT schemas that had spaces instead of underscores.

# v1.0.0-beta.20

## Additions

-   Added support for editing the `LegacyTerrain` content type.
-   Added support for editing the `Data2D` content type.
-   Added support for editing the `Data2DLegacy` content type.
-   Added support for editing the versions `0x00`, `0x01`, `0x02`, `0x03`, `0x04`, `0x05`, `0x06`, and `0x07` of the `SubChunkPrefix` content type.
-   Added full JSON schema support to the Prismarine-NBT editor.
    -   All content types that are editable in the Prismarine-NBT editor have JSON schemas except for `MVillages` and `Villages`.
-   Clicking on the app's icon on the world selection menu will now refresh the world list.
-   Added an "Export As..." submenu to the context menu of sub-tabs to allow for exporting the contents of a LevelDB entry to a file.
    -   It currently supports the following formats:
        -   Binary
        -   Prismarine-NBT JSON
        -   Prismarine-NBT JSON (+Metadata)
        -   SNBT
        -   JSON
        -   Plain Text
-   Added hover text to a few options in the context menu of tabs to tell you that holding ALT while clicking the option causes the option to save the tab in unsafe mode.
-   Added the ability to open sub-tabs in the background instead of immediately switching to them upon opening them by clicking on them while holding ALT (as an alternative for people who don't have a scroll wheel button).
-   Added two new buttons to the "Ticks" tab to allow creating new `PendingTicks` and `RandomTicks` LevelDB entries (a similar feature will be added to other tabs in the future).
-   LevelDB entries in the "Ticks" tab now have a context menu with an option to delete them (this feature will be added to other tabs in the future).
-   Added support for Control+Click (macOS only) and the context menu key being able to open context menus like right-clicking.

## Changes

-   The `Dimension` content type has been split up into three new content types:
    -   `Overworld`
    -   `Nether`
    -   `TheEnd`
-   The `LegacyDimension` content type has been split up into three new content types:
    -   `LegacyOverworld`
    -   `LegacyNether`
    -   `LegacyTheEnd`

## Fixes

-   Fixed a bug where widgets in the Prismarine-NBT and SNBT editors were cut off by the edges of the editor instead of overflowing.
-   Fixed a bug where the recent worlds and folders sections on the taskbar jump list on Windows were removed upon opening the app and were only restored when a tab was opened.

# v1.0.0-beta.19

## Additions

-   macOS builds are now signed and notarized.
    -   This also fixes the issue with the recently opened history was not working on macOS.

# v1.0.0-beta.18

## Additions

-   Integration menus now display the integration's name, author, icon, and description.
-   macOS builds now have icons.
-   Added the paths to the world folder locations for Minecraft and Minecraft Preview running through PlayCover on macOS to the config.

## Changes

-   Header text in integration menus is no longer selectable.
-   Minor design changes to integration menus.

# v1.0.0-beta.17

## Critical Fixes

-   Fixed an issue where the Data3D serializer could corrupt the data by serializing it with a number of bits per block that 32 was not divisible by (also made the parser able to parse those corrupted subchunks, though the referenced palette indices in the values arrays will likely be incorrect for those corrupted subchunks). This fix also fixes the issue mentioned in the `v1.0.0-beta.16` changelog.

# v1.0.0-beta.16

## Fixes

-   Added a temporary "band-aid" fix for a very rare bug where with some very specific chunks, the WorldEdit Bedrock integration would throw an error upon attempting to apply biome changes to that chunk due to failing to parse the Data3D data of that chunk.

# v1.0.0-beta.15

## Additions

-   Added a text editor.
-   Added support for editing the `Digest` content type.
-   Added support for editing the `LevelChunkMetaDataDictionary` content type.
-   Added support for the `ChunkLoadedRequest` content type.
-   Added support for the `BiomeIdsTable` content type.
-   Added support for the `BiomeIdsTable` NBT schema.
-   Added support for the `VillageRaid` content type.
-   Added support for the `VillageRaid` NBT schema.
-   Added support for the `PositionTrackingDB` content type.
-   Added support for the `PositionTrackingLastId` content type.
-   Added support for the `GenerationSeed` content type.
-   Added support for the `LegacyDimension` content type.
-   Added support for the `MVillages` content type.
-   Added support for the `Villages` content type.
-   Added support for the `LevelSpawnWasFixed` content type.
-   Added the ability to scroll the debug overlay with `Shift+F3` and `Shift+F4`.
-   Added a `Discord` button to the `Help` menu.
-   Added the "Integrations" tab.
-   Added an integration with the [WorldEdit Bedrock](https://github.com/SIsilicon/WorldEdit-BE) add-on.
-   The left sidebar is now scrollable.
-   The lock icon of read-only tabs now has hover text.
-   The bullet point modified icons of tabs and sub-tabs now have hover text.
-   Changed the hover text of the close button of sub-tabs from `"Close (Shift to Close Without Saving)"` to `"Save & Close (Shift to Close Without Saving)"`.
-   Holding Shift while clicking the X button of a tab now closes it without saving without a prompt, holding Ctrl+Shift saves and closes the tab.
-   Added a warning before opening a world in Direct Mode.
-   Added the following details to the hover text of worlds in the world selection menu:
    -   Start Count
    -   Play Time
    -   Game Mode
    -   If the world is in hardcore mode.
    -   Multiplayer/Singleplayer
    -   If the world was from a locked template.
    -   If the world was from a world template.
    -   If the world is a single use world.
    -   If the world is only visible in editor mode.
    -   If the world was created in editor mode.
-   Added the ability to open sub-tabs in the background instead of immediately switching to them upon opening them by clicking with the scroll wheel instead of double-clicking.
-   Added an icon for sub-tabs of content type `BiomeData`.
-   Added an icon for sub-tabs of content type `SchedulerWT`.
-   Added a DMG build of the app for macOS.
-   Added the `structureid` search filter to the "Structures" tab.
-   The `File > Open` submenu in the menu bar is now functional.
-   Added more options to the add tab popup menu.
-   All of the options on the add tab popup menu are now functional.
-   The app now supports opening files and folders in it through a file manager (files only), executable arguments, or URI.
-   Added a warning when running the x64 build of the app on an ARM64 machine through a translation layer (except on Windows as there is currently no ARM64 build of the app for Windows).
-   Added recent worlds and folders sections to the taskbar jump list on Windows.
-   Added the `File > Open Recent` submenu to the menu bar on macOS.
-   Added a settings menu.

## Changes

-   Removed the transition of dragged tabs in the tab bars.
-   Redesigned pages and components that are not implemented yet, there is now a graphic and styling instead of just a plain text message saying that it hasn't been implemented yet.

## Fixes

-   Fixed a bug where search filters other than `dbkey` and `nbt` did not support partial matches of the target data, requiring the search query to be exactly the entire target data, which is rarely ever useful.
-   Fixed a bug where tabs' modes were never actually set in the constructor.
-   Symlinks no longer can cause duplicates of worlds to appear in the world selection menu when multiple found world folders resolve to the same real path.
-   Fixed a bug where `TickingArea` sub-tabs opened through the "Ticking Areas" tab had a map icon.
-   The "Repair Force World Corruption" button now updates the list of cached DB keys to remove the deleted keys.
-   The "Force Corrupt World" button now updates the list of cached DB keys to add the created keys.
-   Fixed the search filters for the "Structures" tab.
-   When clicking an option in the add tab popup menu, it now closes the popup menu.
-   Fixed a bug where on macOS, the app would not quit when all windows were closed.
-   Fixed a bug where the app's URI protocol was not functional for any purpose other than opening the app on Windows.
-   Fixed a bug where `MetaDataHash` keys were detected as `BlendingBiomeHeight` keys, `GeneratedPreCavesAndCliffsBlending` keys were detected as `MetaDataHash` keys, and `BlendingBiomeHeight` keys were detected as `GeneratedPreCavesAndCliffsBlending` keys.

## Performance Improvements

-   Masive load time improvements to the worlds list by only getting the application name for the `minecraft:` and `minecraft-preview:` protocols (checking if Minecraft and Minecraft Preview are installed) once instead of per world.

# v1.0.0-beta.14

## Additions

-   Added the paths to the world folder locations for the Minecraft Windows GDK builds to the config.

# v1.0.0-beta.13

## Critical Fixes

-   Fixed a bug where only the first entity or block entity in the following content types was extracted, so when editing them, all other entities in the key would be deleted:
    -   `BlockEntity`
    -   `Entity`
-   Fixed a bug where when editing `level.dat`, the changes did not do anything because it was saved in the wrong format.

## Changes

-   Removed the click sound from the add tab popup menu.

## Fixes

-   Fixed a bug where some platforms (namely Linux) would fail to load the app logo on the main menu of the app due to an extra `/` being appended to the end of the file path.
-   Fixed a bug where when opening a pending tick in the "Ticks" tab, it would open with a content type of `RandomTicks` instead of `PendingTicks`.
-   Fixed a bug where the format type of the `HardcodedSpawners` content type was `NBT` instead of `unknown`.

## Technical Additions

-   Added a new `resource-image://` app-scoped URI protocol to allow loading images from the app's resources folder without specifying a file extension.

# v1.0.0-beta.12

## Additions

-   Added the "Ticks" tab.
-   Added the `showWorldSizesOnWorldList` config option to show the world sizes on the world list on the main menu of the app.
-   Added the `fileSizeUnits` config option to set whether to use binary (KiB, MiB, GiB, etc.) or metric (kB, MB, GB, etc.) file/folder size units.

## Changes

-   Changed two of the default paths for the `minecraftDataFolders` config option to use `%appdata%` instead of `%AppData%`.

## Fixes

-   Fixed a bug where when saving a sub-tab that targeted a file (ex. `level.dat`), it would mark the parent tab as saved if that file was the only modification of the parent tab even though it wasn't saved.
-   Fixed a bug where when closing a sub-tab that targeted a file (ex. `level.dat`) without saving, if that file was the only modification of the parent tab, it would not mark the parent tab as having no unsaved changes.
-   Fixed a bug where the loading screen messages could be selected.
-   Fixed a bug where the context menus for inactive tabs and sub-tab were cut off by the edges of the tab or sub-tab.
-   Fixed a bug where when reordering sub-tabs and dragging the sub-tab to the right of all of the other sub-tabs, the white border would be placed on the left of the sub-tab you were dragging instead of on the right of the rightmost sub-tab.
-   Fixed a bug where the add tab popup menu was shown below the NBT tag type icons in the editor widget overlay bar in the tree editor.

## Performance Improvements

-   The default world icon on the world list on the main menu of the app is now a data URI, which allows it to load instantly.

# v1.0.0-beta.11

## Fixes

-   Fixed a bug where sometimes when trying to open a sub-tab it would instead just switch to another already open sub-tab (it is only supposed to do that if the sub-tabs have the same target file or LevelDB key).

# v1.0.0-beta.10

## Critical Fixes

-   Fixed a bug where when saving a world, the destination files were not deleted first, which caused really weird behavior when the world was open in Minecraft while open in the app, such as bits of data from the copy being edited in the app and the original world being intermixed (you can hold the `ALT` key while saving to use the old mode where it has the weird behavior).
-   Fixed a bug where keys with a content type of `Data3D` or `SubChunkPrefix` were never saved.

## Fixes

-   Fixed a bug where non-button areas of the context menus had a pointer cursor.
-   Fixed a bug where the context menus had the hover title text of the world button the context menu corresponds to.

# v1.0.0-beta.9

## Additions

-   Added the paths to the world folder locations for the Minecraft Windows Preview GDK builds to the config.
-   The config is now versioned.
-   Added 3 new options to the context menu for the worlds on the main menu:
    -   `Open World Folder in (File Explorer/Finder/File Manager)` (depending on the platform) - Opens the world folder in the file manager.
    -   `Open World in Minecraft` - Opens the world in Minecraft.
    -   `Open World in Minecraft Preview` - Opens the world in Minecraft Preview.
-   Added a context menu to tabs, with the following options:
    -   `Close Tab` (only visible when the tab has no unsaved changes) - Closes the tab.
    -   `Save Tab` (only visible when the tab has unsaved changes) - Saves the tab.
    -   `Save & Close Tab` (only visible when the tab has unsaved changes) - Saves the tab and closes it.
    -   `Close Tab Without Saving` (only visible when the tab has unsaved changes) - Closes the tab without saving.
    -   `Save & Close Others` - Saves the tab and closes all other tabs.
    -   `Close Others` - Closes all other tabs.
    -   `(Open Folder/Reveal) in (File Explorer/Finder/File Manager)` (depending on the platform and whether the tab targets a folder or not)
    -   `Favorite` (only visible when the tab targets a world and is not favorited) - Marks the world as a favorite.
    -   `Unfavorite` (only visible when the tab is favorited) - Unmarks the world as a favorite.

## Fixes

-   Fixed a bug where non-button areas of the context menu for the worlds on the main menu had a pointer cursor.
-   Fixed a bug where the context menu for the worlds on the main menu had the hover title text of the world button the context menu corresponds to.
-   Removed many unnecessary console logs.
-   Switched the log type of the search query console log from `info` to `verbose`.
-   The `Select a tab from the left sidebar to get started.` message can no longer be selected.
-   The `File > New Window` menu bar option is now functional (before it did nothing).
-   The `New Window` task button when right-clicking the app on Windows is now functional (before it could only open the app, but if the app was already open, it would not open a new window).
-   Removed many unnecessary console logs.

# v1.0.0-beta.8

## Critical Fixes

-   Fixed a bug where the app would throw errors on startup for non-Windows platforms.

## Additions

-   Added two new debug overlay modes:
    -   `Config (Views)`
    -   `Tab`
-   Added a new config option (`config.debugHUDDropShadow`) to add a drop shadow to the debug overlay to make it more readable.
-   Added a feature where the title of the window changes to display the name of the currently selected tab.
-   Added the ability to import/export/transfer structures to the structures tab.
    -   The structures tab now has 4 new buttons:
        -   `Import Structures` - Opens a file picker to allow for selecting multiple structure files to import.
        -   `Import Structure Folders` - Opens a file picker to allow for selecting multiple folders with structures in them to import, the namespace of the imported structures will be determined by the relative path of the folder to the structure file. If you were to select the `structures` folder of a behavior pack for example, it would import the structures with the exact same names as if you just added the behavior pack onto your world. You can even import every structure on your drive with this really quickly.
        -   `Export Structures` - Opens a file picker to allow for selecting a folder to export the structures to.
        -   `Transfer Structures to Open Tab` - Opens a dialog to select another tab currently open in the app to copy the structures to, you can select tabs in the same window and in other windows.

## Changes

-   Updated several debug overlay modes.
-   `~local_player` is now always the first player in the players tab (before it was always the last player).
-   Updated the search query syntax documentation for a few of the tabs.

## Fixes

-   Fixed the font for the debug overlay.
-   Fixed a bug where the MIME type in the data URIs used for the NBT tag type icons in the tree editor was `false` instead of `image/png`.

# v1.0.0-beta.7

## Additions

-   Added a context menu to the worlds on the main menu of the app.
    -   The context menu has options for:
        -   "Open World" (opens the world in the app)
        -   "Open in Read-Only Mode" (opens the world in a mode where changes cannot be made)
        -   "Open in Direct Mode" (opens the world directly, operating on the actual world files, instead of operating on a copy and replacing the original world with the modified copy upon saving, this mode also has the side effect of changes being applied immediately, and if something goes wrong, it affects the original world (so it is HIGHLY recommended to make a backup before using this mode), this mode also cannot be used while the world is open in Minecraft)
        -   "Favorite"/"Unfavorite" (allows for marking a world as a favorite, which will make it appear at the top of the worlds list)

## Changes

-   The worlds list on the main menu of the app is now sorted in descending order of when they were last opened in Minecraft.

## Fixes

-   Fixed a bug where reordering sub-tabs was broken and would put the sub-tab at the wrong index.

## Performance Improvements

-   The tree editor now loads the NBT tag type icons as data URIs, which allows them to load instantly.

# v1.0.0-beta.6

## Critical Fixes

-   Fixed a bug where editing the contents of a LevelDB key that had any control characters in their data in the SNBT editor would cause the data of that key to get erased, preventing the tab from saving, and as a result, preventing closing of the tab and preventing the world from saving.

## Additions

-   Added the "Fun" tab.
-   Added pinned tabs! Now you can pin tabs in a world and they will be re-opened whenever you open that world in the app.
-   Added a context menu to sub-tabs, allowing for pinning/unpinning sub-tabs, closing sub-tabs without saving them, and undoing any unsaved changes to a sub-tab without closing the tab, which is really handy if you mess up the data of the tab but don't want to lose all your unsaved changes from other sub-tabs.
-   Added an unsaved sub-tab indicator.
-   When opening a sub-tab for a non-existent LevelDB, it now displays a message saying the key doesn't exist, and depending on the content type of the key, a button to create the key will be displayed.

## Changes

-   The `CTRL+W` keyboard shortcut no longer closes the window (this is so that in the future, it can be made to close the currently selected sub-tab or tab instead).
-   The `CTRL+M` keyboard shortcut no longer minimizes the window.
-   Updated the sizing and positioning of the unsaved tab indicator.

## Fixes

-   Fixed a bug where the display names of `SubChunkPrefix` keys did not include the subchunk index if it was 0.
-   Fixed a bug where the "Repair Forced World Corruption" tab did not show up when forced world corruption was detected.
-   Fixed a bug where editors using Monaco Editor (ex. the Prismarine-NBT and SNBT editors) would be completely blank if the tab's data was not loaded or missing, now they instead display a read-only editor with the text "Data is not loaded.".
-   Fixed a bug where the map previews in the maps tab had a bunch of extra unnecessary whitespace around them, that made you have to scroll for too long to reach the bottom to access the page navigation buttons.
-   Fixed a bug where closing a sub-tab would switch your active tab to the closest sub-tab or to nothing, even if the closed sub-tab was not the active sub-tab at the time.
-   Fixed a bug where when saving a world, the save window could sometimes get stuck open, with the close button disabled, requiring `ALT+F4` to close it.

# v1.0.0-beta.5

## Additions

-   Made the search bar on the players tab functional.
-   The app now notifies you when opened if an update is available.
-   On Windows, right clicking the app in the taskbar now has "New Window" task option.
-   When opening a world, that world is now added to the app's recent documents list.

## Changes

-   When an error occurs while saving a world, it is now opened in an actual error dialog instead of the progress bar window to make it actually readable.

# v1.0.0-beta.4

## Additions

-   Added the "Structures" tab.

# v1.0.0-beta.3

## Changes

-   Removed `package-lock.json` from `.gitignore`.

## Fixes

-   Fixed the macOS build and a few other builds that had their native `node-leveldb.node` binary missing or in the wrong location.

# v1.0.0-beta.2

## Additions

-   Added the "Ticking Areas" tab.
-   Added the "Portals" tab.

## Removals

-   Removed the "Search" tab as there is already the view files tab which serves the same purpose.

## Fixes

-   Fixed the replace map image dialog to allow selecting images.

# v1.0.0-beta.1

-   Initial release
