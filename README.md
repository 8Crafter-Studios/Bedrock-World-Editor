# 8Crafter's Bedrock World Editor

> [!IMPORTANT]
> Due to an Apple Developer account transfer, on macOS the built-in auto-updater in versions of the app prior to v1.0.0-beta.42 has stopped working and you will need to download v1.0.0-beta.44 or later manually from GitHub for automatic updates to work again.

An NBT and LevelDB editor for Minecraft Bedrock Edition.

Not sure which release file to download? Use the [Quick Downloads selector](https://wiki.8crafter.com/bwe/general/downloading#quick-downloads) on the wiki to automatically match your operating system and architecture.

This app is still in beta, so please report any issues you find [here](https://github.com/8Crafter-Studios/Bedrock-World-Editor/issues).

For support you can [email 8Crafter](mailto:8crafteryt@gmail.com) or ask for help on one of the Discord servers listed below.

There are two places on Discord to discuss the app or ask for help:

-   The [8Crafter Studios](https://discord.8crafter.com) discord server.
-   The [Bedrock OSS](https://discord.gg/jJfC7QzSgj) discord server in the [bedrock-world-editor](https://discord.com/channels/494194063730278411/1575558334055055471) channel.

The privacy policy and code signing policy can be found [here](https://wiki.8crafter.com/bwe/general/general-information#privacy-policy).

This is an unofficial tool, it is not affiliated with Mojang or Microsoft.

## Overview

This app supports Windows, Linux, and macOS (Darwin). iOS and Android support is planned but not implemented yet.

Even though iOS is not supported yet, you can still edit worlds from your iPhone/iPad without needing to transfer them to your computer. You can edit your iPhone/iPad's worlds directly from the app on your computer, and if your computer runs macOS, you don't even need a cable, you can edit them over Wi-Fi. This does not require jailbreaking either, you can do it on any iPhone/iPad. More information can be found [here](https://wiki.8crafter.com/bwe/advanced/editing-ios-worlds).

<!-- TODO: Test Pocket Edition v0.1.0 Demo. -->

The app fully supports every version of Bedrock Edition, Pocket Edition, Education Edition, and China Edition all the way back to the very first Pocket Edition version (Pocket Edition v0.1.0 Alpha).

More information on the app can be found on the [wiki](https://wiki.8crafter.com/bwe/).

[Changelog](https://github.com/8Crafter-Studios/Bedrock-World-Editor/blob/main/Changelog.md)

## Supported Add-Ons for Detecting Player Names

This is a list of add-ons that if you have any of them on your world, then this app can read the player names that they saved to the world's dynamic properties, allowing you to see players' names in the "Players" tab, as well as search for players by their name.

-   [8Crafter's Server Utilities & Debug Sticks](https://wiki.8crafter.com/andexdb/general/server-utilities.html)
-   [Bedrock World Editor - Player Name Saver](https://github.com/8Crafter-Studios/BWE-Player-Name-Saver/releases/latest)

If you have an add-on that saves players' names, and you want it to be supported, email 8Crafter at [8crafteryt@gmail.com](mailto:8crafteryt@gmail.com) or create a pull request to add it (the file that contains the parsers is [here](https://github.com/8Crafter-Studios/mcbe-leveldb/blob/main/DBUtils.ts), just add a function to parse it to the `playerUUIDToNameDynamicPropertyParsers` array in that file).

<!-- TODO -->
<!-- ## Add-Ons With Integrations

This is a list of add-ons that the Bedrock World Editor has integrations with.-->

## Video

[![Bedrock World Editor showcase video](https://img.youtube.com/vi/c3x2mJeebRM/0.jpg)](https://www.youtube.com/watch?v=c3x2mJeebRM)

## Star History

<a href="https://www.star-history.com/?repos=8Crafter-Studios%2Fbedrock-world-editor&type=date&legend=top-left">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=8Crafter-Studios/bedrock-world-editor&type=date&theme=dark&legend=top-left" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=8Crafter-Studios/bedrock-world-editor&type=date&legend=top-left" />
   <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=8Crafter-Studios/bedrock-world-editor&type=date&legend=top-left" />
 </picture>
</a>

## Building Locally

If you want to build the app locally, do the following:

1.  Clone this repository.
2.  Run `npm i`.
3.  Run `npm run make`.
4.  Look in the `out/make` directory for the installer.

## Testing Locally

If you want to locally run the app without having to wait to the installer to build, or if you are developing it, do the following:

1.  Clone this repository.
2.  Run `npm i`.
3.  Run `npm run start`.
