import { MakerDeb } from "@electron-forge/maker-deb";
import { MakerDMG } from "@electron-forge/maker-dmg";
import { MakerRpm } from "@electron-forge/maker-rpm";
import { MakerSquirrel } from "@electron-forge/maker-squirrel";
import { MakerZIP } from "@electron-forge/maker-zip";
import { FusesPlugin } from "@electron-forge/plugin-fuses";
import { VitePlugin } from "@electron-forge/plugin-vite";
import type { PublisherGitHubConfig } from "@electron-forge/publisher-github";
import type { ForgeConfig, ForgeMakeResult, ResolvedForgeConfig } from "@electron-forge/shared-types";
import { FuseV1Options, FuseVersion } from "@electron/fuses";
import { type ChildProcess, spawn } from "node:child_process";
import { existsSync, renameSync, rmSync } from "node:fs";
import path from "node:path";
import { loadEnvFile } from "node:process";
import type { ConfigEnv } from "vite";

if (existsSync(path.join(__dirname, ".env"))) loadEnvFile(path.join(__dirname, ".env"));

const osxSigningEnabled: boolean = !!(
    process.env.APPLE_SIGNING_IDENTITY &&
    process.env.APPLE_TEAM_ID &&
    process.env.APPLE_ID &&
    process.env.APPLE_ID_APP_SPECIFIC_PASSWORD
);

const config: ForgeConfig = {
    packagerConfig: {
        asar: {
            unpack: "**/leveldb-zlib/**",
        },
        name: "Bedrock World Editor",
        executableName: "bedrock-world-editor",
        protocols: [
            {
                name: "Bedrock World Editor",
                schemes: ["bedrock-world-editor"],
            },
        ],
        icon: "./resources/icon",
        overwrite: true,
        extraResource: ["./resources"],
        osxSign:
            osxSigningEnabled ?
                {
                    identity: process.env.APPLE_SIGNING_IDENTITY!,
                }
            :   undefined!,
        osxNotarize: /* osxSigningEnabled ?
                {
                    appleId: process.env.APPLE_ID!,
                    appleIdPassword: process.env.APPLE_ID_APP_SPECIFIC_PASSWORD!,
                    teamId: process.env.APPLE_TEAM_ID!,
                }
            :   */ undefined!,
        appBundleId: "com.8crafter.bedrock-world-editor",
        appCategoryType: "public.app-category.developer-tools",
        appCopyright: "Copyright © 2025-2026 8Crafter Studios",
    },
    rebuildConfig: { extraModules: ["@electron/remote"] /* , ignoreModules: ["@8crafter/leveldb-zlib"] */, disablePreGypCopy: false },
    makers: [
        new MakerSquirrel((arch: string) => ({
            setupIcon: "resources/icon.ico",
            setupExe: `Bedrock.World.Editor-win32-${arch}-${(require("./package.json") as typeof import("./package.json")).version} Setup.exe`,
            iconUrl: "https://raw.githubusercontent.com/8Crafter-Studios/Bedrock-World-Editor/refs/heads/main/resources/icon.ico",
            // loadingGif // TODO: Make a custom loading GIF for the installer.
        })),
        new MakerZIP({}),
        new MakerRpm(
            {
                options: {
                    icon: "resources/icon.png",
                    mimeType: ["x-scheme-handler/bedrock-world-editor"],
                    categories: ["Development", "Utility"],
                    homepage: "https://github.com/8Crafter-Studios/Bedrock-World-Editor", // TEST: This should show up inside of things like the GDebi Package Installer and maybe the Discover app.
                    // license // TEST: See if this is already inferred and does not need to be specified here.
                },
            },
            ["linux"]
        ),
        new MakerDeb({
            options: {
                icon: "resources/icon.png",
                mimeType: ["x-scheme-handler/bedrock-world-editor"],
                categories: ["Development", "Utility"],
                section: "editors",
                homepage: "https://github.com/8Crafter-Studios/Bedrock-World-Editor", // TEST: This should show up inside of things like the GDebi Package Installer and maybe the Discover app.
            },
        }),
        new MakerDMG({
            // background // TODO: Make a background image for the DMG window.
            icon: "resources/icon.icns",
            name: "Bedrock World Editor",
        }),
    ],
    publishers: [
        {
            name: "@electron-forge/publisher-github",
            config: {
                repository: {
                    owner: "8Crafter-Studios",
                    name: "Bedrock-World-Editor",
                },
                prerelease: false,
                generateReleaseNotes: true,
                draft: true,
            } satisfies PublisherGitHubConfig,
        },
    ],
    plugins: [
        new VitePlugin({
            // `build` can specify multiple entry builds, which can be Main process, Preload scripts, Worker process, etc.
            // If you are familiar with Vite configuration, it will look really familiar.
            build: [
                {
                    // `entry` is just an alias for `build.lib.entry` in the corresponding file of `config`.
                    entry: "src/main.ts",
                    config: "vite.main.config.ts",
                    target: "main",
                },
                {
                    entry: "src/preload.ts",
                    config: "vite.preload.config.ts",
                    target: "preload",
                },
                { entry: "node_modules/monaco-editor/esm/vs/editor/editor.worker.js", config: "vite.misc.worker.config.ts" },
            ],
            renderer: [
                {
                    name: "main_window",
                    config: "vite.renderer.config.ts",
                },
            ],
        }),
        // Fuses are used to enable/disable various Electron functionality
        // at package time, before code signing the application
        new FusesPlugin({
            version: FuseVersion.V1,
            [FuseV1Options.RunAsNode]: false,
            [FuseV1Options.EnableCookieEncryption]: true,
            [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
            [FuseV1Options.EnableNodeCliInspectArguments]: false,
            [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
            [FuseV1Options.OnlyLoadAppFromAsar]: true,
        }),
    ],
    hooks: {
        packageAfterPrune: async (_config: ResolvedForgeConfig, build_path: string): Promise<void> => {
            const vite_config = await import("./vite.main.config.ts");
            const external: Exclude<NonNullable<NonNullable<ReturnType<typeof vite_config.default>["build"]>["rollupOptions"]>["external"], undefined> | [] =
                (vite_config?.default({ command: "build", mode: "production" } as ConfigEnv<"build">)?.build?.rollupOptions?.external ?? []) || [];
            const commands: string[] = [
                "install",
                "--no-package-lock",
                "--no-save",
                ...(typeof external === "string" ?
                    external.endsWith(".node") ?
                        []
                    :   [external]
                : external instanceof Array ?
                    external.filter((external: string | RegExp): external is string => typeof external === "string" && !external.endsWith(".node"))
                :   []),
            ];

            return void (await new Promise((resolve: (value?: never) => void, reject: (reason?: any) => void): void => {
                const npm: ChildProcess = spawn("npm", commands, {
                    cwd: build_path,
                    stdio: "inherit",
                    shell: true,
                });

                npm.on("close", (code: number | null): void => {
                    if (code === 0) {
                        /* writeFileSync(
                            path.join(build_path, "node_modules/leveldb-zlib/binding.js"),
                            `const helper = require('./helpers/buildPath.js')
const path = require('path')
const debug = require('debug')('leveldb')

if (!process.versions.electron) {
  // Electron has its own crash handler, and segfault-handler
  // uses NAN which is a hassle, so only load outside electron
  try {
    const SegfaultHandler = require('segfault-handler')
    SegfaultHandler.registerHandler('crash.log')
  } catch (e) {
    debug('[leveldb] segfault handler is not installed. If you run into crashing issues, install it with \`npm i -D segfault-handler\` to get debug info on native crashes')
  }
}

let bindings
const pathToSearch = helper.getPath()
console.log(5768.1029, pathToSearch, bindings, helper, __dirname);
if (pathToSearch) {
  const rpath = path.join(__dirname, pathToSearch, '/node-leveldb.node')
  try {
    bindings = require(rpath)
  } catch (e) {
    debug(e)
    debug('[leveldb] did not find lib in ', rpath)
  }
}
if (!bindings) {
  bindings = require('bindings')('node-leveldb.node')
}

module.exports = bindings
`
                        ); */
                        // const cleanedModulePath: string = path.resolve(__dirname, "node_modules", "@8crafter/leveldb-zlib");
                        // const targetModulePath: string = path.join(build_path, "node_modules", "@8crafter/leveldb-zlib");

                        // try {
                        //     if (existsSync(cleanedModulePath)) {
                        //         console.log(`Replacing leveldb-zlib with cleaned version...`);

                        //         // Remove the bloated version
                        //         rmSync(targetModulePath, { recursive: true, force: true });

                        //         // Copy the cleaned version
                        //         cpSync(cleanedModulePath, targetModulePath, { recursive: true });

                        //         console.log(`✔ leveldb-zlib replaced successfully`);
                        //     } else {
                        //         console.warn(`⚠ Cleaned module not found at ${cleanedModulePath}`);
                        //     }
                        // } catch (err) {
                        //     console.error(`❌ Failed to replace leveldb-zlib:`, err);
                        // }
                        for (const dir of [
                            ...(process.platform !== "win32" ? ["win32-10-x64"] : []),
                            ...(process.platform !== "darwin" ? ["darwin-24-arm64"] : []),
                            ...(process.platform !== "linux" ? ["linux-6-x64"] : []),
                        ]) {
                            const target: string = path.join(build_path, "node_modules", "@8crafter", "leveldb-zlib", "prebuilds", dir);
                            console.log(`Attempting to remove ${target}...`);
                            if (existsSync(target)) {
                                console.log(`Found ${target}...`);
                                rmSync(target, { recursive: true, force: true });
                                console.log(`Removed ${target}...`);
                            } else {
                                console.log(`Did not find ${target}...`);
                            }
                        }
                        console.log(`Removed other prebuilds from package.`);
                        resolve();
                        return;
                    }

                    // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
                    reject(`Process exited with code: ${code}`);
                });

                npm.on("error", reject);
            }));
        } /* 
        postMake: async (forgeConfig: ResolvedForgeConfig, results: ForgeMakeResult[]): Promise<void> => {
            const version = require("./package.json").version;

            for (const result of results) {
                if (result.arch && result.platform === "win32") {
                    const arch = result.arch;
                    const outputPath = result.artifacts;
                    console.log(`Arch: ${arch}`, `Output Path: ${outputPath}`);
                      for (const file of result.artifacts) {
                        if (file.includes('Setup') || file.includes('full.nupkg')) {
                          const oldPath = path.join(outputPath, file);
                          const ext = path.extname(file);
                          const base = path.basename(file, ext);
                          const newName = `${base}-${arch}-${version}${ext}`;
                          const newPath = path.join(outputPath, newName);
                          fs.renameSync(oldPath, newPath);
                          console.log(`Renamed ${file} → ${newName}`);
                        }
                }
            }
        }, */,
        postMake: async (_forgeConfig: ResolvedForgeConfig, results: ForgeMakeResult[]) => {
            if (process.platform !== "darwin") return;

            renameDMG: {
                const targetPath: string = path.join(__dirname, "./out/make/Bedrock World Editor.dmg");
                if (!existsSync(targetPath)) break renameDMG;
                const targetResult: ForgeMakeResult | undefined = results.find((v: ForgeMakeResult): boolean => v.artifacts.includes(targetPath));
                if (!targetResult) throw new ReferenceError(`Failed to get arch for "${targetPath}" when attempting to rename DMG.`);
                const newPath: string = path.join(
                    targetPath,
                    `../Bedrock World Editor-darwin-${targetResult.arch}-${(targetResult.packageJSON as typeof import("./package.json")).version}.dmg`
                );
                targetResult.artifacts.splice(targetResult.artifacts.indexOf(targetPath), 1, newPath);
                renameSync(targetPath, newPath);
            }

            if (!osxSigningEnabled) return;
            const { spawn } = require("child_process") as typeof import("child_process");

            await new Promise((resolve: (value?: never) => void, reject) => {
                const p = spawn("./scripts/notarize.sh", [], { stdio: "inherit" });
                p.on("exit", (code) => (code === 0 ? void resolve() : void reject(new Error(`notarize failed: ${code}`))));
            });
        },
    },
};

export default config;
