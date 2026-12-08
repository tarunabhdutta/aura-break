# Third-party notices

AURA BREAK is by Tarunabh Dutta. It is built on the open-source components listed here, which remain the work of their authors and keep their own licences.

The tables come from `pnpm-lock.yaml`, `Cargo.lock` and each package's metadata. Where a package offers a choice such as `MIT OR Apache-2.0`, AURA BREAK uses it under a permissive option. MPL-2.0 crates (`cssparser`, `cssparser-macros`, `dtoa-short`, `option-ext`, `selectors`) are used unmodified.

The Android build also uses Capacitor (core, android, app and local-notifications, MIT licence, Copyright (c) Ionic) and the AndroidX libraries (Apache-2.0).

## External components, not in this repository

- **Microsoft Edge WebView2 Runtime and Microsoft Visual C++ Redistributable:** downloaded by `scripts/fetch_redist.ps1` and embedded in the offline installer. Microsoft's licence terms apply, and the NSIS script installs them unchanged.
- **NVIDIA NVML:** read at run time through `nvml-wrapper` where an NVIDIA driver is present. It is not bundled.
- **Voice and sound:** the spoken voice, chimes and rain, river, forest, tanpura and lo-fi backgrounds were produced with ElevenLabs on the author's account. The valley music beds and theme were produced with Suno on the author's paid account. All of them ship as audio files. Neither service is bundled and the app never contacts either. They are covered by ASSETS-LICENSE.md in this repository, subject to the terms of ElevenLabs and Suno. The binaural tracks are synthesised by `scripts/build_audio.py`.
- **NSIS:** builds the installer. zlib/libpng licence.
- **Fonts:** Marcellus (Astigmatic) and Manrope (Mikhail Sharanda), through Fontsource, under the SIL Open Font License 1.1.
- **Location pictures:** the eight pictures in `src/assets/world/` ship as image files and are covered by ASSETS-LICENSE.md in this repository.


## JavaScript packages shipped in the app

| Package | Version | Licence | Copyright or author, as stated by the package |
|---|---|---|---|
| @floating-ui/core | 1.7.5 | MIT | Copyright (c) 2021-present Floating UI contributors |
| @floating-ui/dom | 1.7.6 | MIT | Copyright (c) 2021-present Floating UI contributors |
| @floating-ui/react-dom | 2.1.8 | MIT | Copyright (c) 2021-present Floating UI contributors |
| @floating-ui/utils | 0.2.11 | MIT | Copyright (c) 2021-present Floating UI contributors |
| @radix-ui/number | 1.1.1 | MIT |  |
| @radix-ui/primitive | 1.1.3 | MIT | Copyright (c) 2022 WorkOS |
| @radix-ui/react-arrow | 1.1.7 | MIT | Copyright (c) 2022 WorkOS |
| @radix-ui/react-collection | 1.1.7 | MIT | Copyright (c) 2022 WorkOS |
| @radix-ui/react-compose-refs | 1.1.2 | MIT |  |
| @radix-ui/react-context | 1.1.2 | MIT |  |
| @radix-ui/react-dialog | 1.1.15 | MIT | Copyright (c) 2022 WorkOS |
| @radix-ui/react-direction | 1.1.1 | MIT |  |
| @radix-ui/react-dismissable-layer | 1.1.11 | MIT | Copyright (c) 2022 WorkOS |
| @radix-ui/react-focus-guards | 1.1.3 | MIT | Copyright (c) 2022 WorkOS |
| @radix-ui/react-focus-scope | 1.1.7 | MIT | Copyright (c) 2022 WorkOS |
| @radix-ui/react-id | 1.1.1 | MIT |  |
| @radix-ui/react-popper | 1.2.8 | MIT | Copyright (c) 2022 WorkOS |
| @radix-ui/react-portal | 1.1.9 | MIT | Copyright (c) 2022 WorkOS |
| @radix-ui/react-presence | 1.1.5 | MIT | Copyright (c) 2022 WorkOS |
| @radix-ui/react-primitive | 2.1.3 | MIT | Copyright (c) 2022 WorkOS |
| @radix-ui/react-roving-focus | 1.1.11 | MIT | Copyright (c) 2022 WorkOS |
| @radix-ui/react-slider | 1.3.6 | MIT | Copyright (c) 2022 WorkOS |
| @radix-ui/react-slot | 1.2.3 | MIT | Copyright (c) 2022 WorkOS |
| @radix-ui/react-tabs | 1.1.13 | MIT | Copyright (c) 2022 WorkOS |
| @radix-ui/react-tooltip | 1.2.8 | MIT | Copyright (c) 2022 WorkOS |
| @radix-ui/react-use-callback-ref | 1.1.1 | MIT |  |
| @radix-ui/react-use-controllable-state | 1.2.2 | MIT | Copyright (c) 2022 WorkOS |
| @radix-ui/react-use-effect-event | 0.0.2 | MIT | Copyright (c) 2022 WorkOS |
| @radix-ui/react-use-escape-keydown | 1.1.1 | MIT |  |
| @radix-ui/react-use-layout-effect | 1.1.1 | MIT |  |
| @radix-ui/react-use-previous | 1.1.1 | MIT |  |
| @radix-ui/react-use-rect | 1.1.1 | MIT |  |
| @radix-ui/react-use-size | 1.1.1 | MIT |  |
| @radix-ui/react-visually-hidden | 1.2.3 | MIT | Copyright (c) 2022 WorkOS |
| @radix-ui/rect | 1.1.1 | MIT |  |
| @tauri-apps/api | 2.11.0 | Apache-2.0 OR MIT | Copyright (c) 2017 - Present Tauri Apps Contributors |
| aria-hidden | 1.2.6 | MIT | Copyright (c) 2017 Anton Korzunov |
| detect-node-es | 1.1.0 | MIT | Copyright (c) 2017 Ilya Kantor |
| framer-motion | 11.18.2 | MIT | Copyright (c) 2018 Framer B.V. |
| get-nonce | 1.0.1 | MIT | Copyright (c) 2020 Anton Korzunov |
| js-tokens | 4.0.0 | MIT | Copyright (c) 2014, 2015, 2016, 2017, 2018 Simon Lydell |
| loose-envify | 1.4.0 | MIT | Copyright (c) 2015 Andres Suarez <zertosh@gmail.com> |
| motion-dom | 11.18.1 | MIT | Copyright (c) 2024 [Motion](https://motion.dev) B.V. |
| motion-utils | 11.18.1 | MIT | Copyright (c) 2024 [Motion](https://motion.dev) B.V. |
| react | 18.3.1 | MIT | Copyright (c) Facebook, Inc. and its affiliates. |
| react-dom | 18.3.1 | MIT | Copyright (c) Facebook, Inc. and its affiliates. |
| react-remove-scroll | 2.7.2 | MIT | Copyright (c) 2017 Anton Korzunov |
| react-remove-scroll-bar | 2.3.8 | MIT | Anton Korzunov |
| react-style-singleton | 2.2.3 | MIT | Copyright (c) 2017 Anton Korzunov |
| scheduler | 0.23.2 | MIT | Copyright (c) Facebook, Inc. and its affiliates. |
| tslib | 2.8.1 | 0BSD | Copyright (c) Microsoft Corporation. |
| use-callback-ref | 1.3.3 | MIT | Copyright (c) 2017 Anton Korzunov |
| use-sidecar | 1.1.3 | MIT | Copyright (c) 2017 Anton Korzunov |

## Rust crates compiled into the app

| Package | Version | Licence | Copyright or author, as stated by the package |
|---|---|---|---|
| adler2 | 2.0.1 | 0BSD OR MIT OR Apache-2.0 | Copyright (C) Jonas Schievink <jonasschievink@gmail.com> |
| ahash | 0.8.12 | MIT OR Apache-2.0 | Copyright (c) 2018 Tom Kaitchuck |
| aho-corasick | 1.1.4 | Unlicense OR MIT | Copyright (c) 2015 Andrew Gallant |
| alloc-no-stdlib | 2.0.4 | BSD-3-Clause | Copyright (c) 2016 Dropbox, Inc. |
| alloc-stdlib | 0.2.2 | BSD-3-Clause | Daniel Reiter Horn |
| anstream | 1.0.0 | MIT OR Apache-2.0 | Copyright (c) Individual contributors |
| anstyle | 1.0.14 | MIT OR Apache-2.0 | Copyright (c) Individual contributors |
| anstyle-parse | 1.0.0 | MIT OR Apache-2.0 | Copyright (c) Individual contributors |
| anstyle-query | 1.1.5 | MIT OR Apache-2.0 | Copyright (c) Individual contributors |
| anstyle-wincon | 3.0.11 | MIT OR Apache-2.0 | Copyright (c) Individual contributors |
| anyhow | 1.0.102 | MIT OR Apache-2.0 | David Tolnay |
| auto-launch | 0.5.0 | MIT | Copyright (c) 2022 zzzgydi |
| autocfg | 1.5.0 | Apache-2.0 OR MIT | Copyright (c) 2018 Josh Stone |
| base64 | 0.22.1 | MIT OR Apache-2.0 | Copyright (c) 2015 Alice Maz |
| bit-set | 0.8.0 | Apache-2.0 OR MIT | Copyright (c) 2023 The Rust Project Developers |
| bit-vec | 0.8.0 | Apache-2.0 OR MIT | Copyright (c) 2023 The Rust Project Developers |
| bitflags | 1.3.2 | MIT/Apache-2.0 | Copyright (c) 2014 The Rust Project Developers |
| bitflags | 2.11.1 | MIT OR Apache-2.0 | Copyright (c) 2014 The Rust Project Developers |
| block-buffer | 0.10.4 | MIT OR Apache-2.0 | Copyright (c) 2018-2019 The RustCrypto Project Developers |
| brotli | 8.0.2 | BSD-3-Clause AND MIT | Copyright (c) 2009, 2010, 2013-2016 by the Brotli Authors. |
| brotli-decompressor | 5.0.0 | BSD-3-Clause/MIT | Copyright (c) 2016 Dropbox, Inc. |
| bs58 | 0.5.1 | MIT/Apache-2.0 | Copyright (c) 2016 The roaring-rs developers. |
| bytemuck | 1.25.0 | Zlib OR Apache-2.0 OR MIT | Copyright (c) 2019 Daniel "Lokathor" Gee. |
| byteorder | 1.5.0 | Unlicense OR MIT | Copyright (c) 2015 Andrew Gallant |
| byteorder-lite | 0.1.0 | Unlicense OR MIT | Copyright (c) 2015 Andrew Gallant |
| bytes | 1.11.1 | MIT | Copyright (c) 2018 Carl Lerche |
| camino | 1.2.2 | MIT OR Apache-2.0 | Without Boats, Ashley Williams, Steve Klabnik |
| cargo_metadata | 0.19.2 | MIT | Oliver Schneider |
| cargo_toml | 0.22.3 | Apache-2.0 OR MIT | Kornel |
| cargo-platform | 0.1.9 | MIT OR Apache-2.0 |  |
| cc | 1.2.62 | MIT OR Apache-2.0 | Copyright (c) 2014 Alex Crichton |
| cfb | 0.7.3 | MIT | Copyright (c) 2017 Matthew D. Steele |
| cfg-if | 1.0.4 | MIT OR Apache-2.0 | Copyright (c) 2014 Alex Crichton |
| chrono | 0.4.44 | MIT OR Apache-2.0 | Copyright (c) 2014, Kang Seonghoon. |
| colorchoice | 1.0.5 | MIT OR Apache-2.0 | Copyright (c) Individual contributors |
| cookie | 0.18.1 | MIT OR Apache-2.0 | Copyright 2017 Sergio Benitez; Copyright 2014 Alex Chricton |
| cpal | 0.15.3 | Apache-2.0 |  |
| cpufeatures | 0.2.17 | MIT OR Apache-2.0 | Copyright (c) 2020-2025 The RustCrypto Project Developers |
| crc32fast | 1.5.0 | MIT OR Apache-2.0 | Copyright (c) 2018 Sam Rijs, Alex Crichton and contributors |
| crossbeam-channel | 0.5.15 | MIT OR Apache-2.0 | Copyright (c) 2019 The Crossbeam Project Developers |
| crossbeam-deque | 0.8.6 | MIT OR Apache-2.0 | Copyright (c) 2019 The Crossbeam Project Developers |
| crossbeam-epoch | 0.9.18 | MIT OR Apache-2.0 | Copyright (c) 2019 The Crossbeam Project Developers |
| crossbeam-utils | 0.8.21 | MIT OR Apache-2.0 | Copyright (c) 2019 The Crossbeam Project Developers |
| crypto-common | 0.1.7 | MIT OR Apache-2.0 | Copyright (c) 2021 RustCrypto Developers |
| cssparser | 0.36.0 | MPL-2.0 | Simon Sapin |
| cssparser-macros | 0.6.1 | MPL-2.0 | Simon Sapin |
| ctor | 0.8.0 | Apache-2.0 OR MIT | Matt Mastracci |
| ctor-proc-macro | 0.0.7 | Apache-2.0 OR MIT | Matt Mastracci |
| darling | 0.20.11 | MIT | Copyright (c) 2017 Ted Driggs |
| darling | 0.23.0 | MIT | Copyright (c) 2017 Ted Driggs |
| darling_core | 0.20.11 | MIT | Copyright (c) 2017 Ted Driggs |
| darling_core | 0.23.0 | MIT | Copyright (c) 2017 Ted Driggs |
| darling_macro | 0.20.11 | MIT | Copyright (c) 2017 Ted Driggs |
| darling_macro | 0.23.0 | MIT | Copyright (c) 2017 Ted Driggs |
| dasp_sample | 0.11.0 | MIT OR Apache-2.0 | mitchmindtree |
| deranged | 0.5.8 | MIT OR Apache-2.0 | Copyright 2024 Jacob Pratt et al. |
| derive_more | 2.1.1 | MIT | Copyright (c) 2016 Jelte Fennema |
| derive_more-impl | 2.1.1 | MIT | Copyright (c) 2016 Jelte Fennema |
| digest | 0.10.7 | MIT OR Apache-2.0 | Copyright (c) 2017 Artyom Pavlov |
| dirs | 6.0.0 | MIT OR Apache-2.0 | Copyright (c) 2018-2019 dirs-rs contributors |
| dirs-sys | 0.5.0 | MIT OR Apache-2.0 | Copyright (c) 2018-2019 dirs-rs contributors |
| displaydoc | 0.2.5 | MIT OR Apache-2.0 | Jane Lusby |
| dom_query | 0.27.0 | MIT | Copyright (c) 2023 Mykola Humanov |
| dpi | 0.1.2 | Apache-2.0 AND MIT | Copyright (c) 2018 Jorge Aparicio; Copyright © 2005-2020 Rich Felker, et al. |
| dtoa | 1.0.11 | MIT OR Apache-2.0 | David Tolnay |
| dtoa-short | 0.3.5 | MPL-2.0 | Xidorn Quan |
| dtor | 0.3.0 | Apache-2.0 OR MIT | Matt Mastracci |
| dtor-proc-macro | 0.0.6 | Apache-2.0 OR MIT | Matt Mastracci |
| dunce | 1.0.5 | CC0-1.0 OR MIT-0 OR Apache-2.0 | Kornel |
| dyn-clone | 1.0.20 | MIT OR Apache-2.0 | David Tolnay |
| either | 1.15.0 | MIT OR Apache-2.0 | Copyright (c) 2015 |
| embed-resource | 3.0.9 | MIT | Copyright (c) 2017 nabijaczleweli |
| env_filter | 1.0.1 | MIT OR Apache-2.0 | Copyright (c) Individual contributors |
| env_logger | 0.11.10 | MIT OR Apache-2.0 | Copyright (c) Individual contributors |
| equivalent | 1.0.2 | Apache-2.0 OR MIT | Copyright (c) 2016--2023 |
| erased-serde | 0.4.10 | MIT OR Apache-2.0 | David Tolnay |
| fallible-iterator | 0.3.0 | MIT/Apache-2.0 | Copyright (c) 2015 The rust-openssl-verify Developers |
| fallible-streaming-iterator | 0.1.9 | MIT/Apache-2.0 | Copyright (c) 2016 The fallible-streaming-iterator Developers |
| fastrand | 2.4.1 | Apache-2.0 OR MIT | Stjepan Glavina |
| fdeflate | 0.3.7 | MIT OR Apache-2.0 | The image-rs Developers |
| find-msvc-tools | 0.1.9 | MIT OR Apache-2.0 | Copyright (c) 2014 Alex Crichton |
| flate2 | 1.1.9 | MIT OR Apache-2.0 | Copyright (c) 2014-2026 Alex Crichton |
| fnv | 1.0.7 | Apache-2.0 / MIT | Copyright (c) 2017 Contributors |
| foldhash | 0.2.0 | Zlib | Copyright (c) 2024 Orson Peters |
| form_urlencoded | 1.2.2 | MIT OR Apache-2.0 | Copyright (c) 2013-2016 The rust-url developers |
| generic-array | 0.14.7 | MIT | Copyright (c) 2015 Bartłomiej Kamiński |
| getrandom | 0.3.4 | MIT OR Apache-2.0 | Copyright (c) 2018-2025 The rust-random Project Developers; Copyright (c) 2014 The Rust Project Developers |
| getrandom | 0.4.2 | MIT OR Apache-2.0 | Copyright (c) 2018-2026 The rust-random Project Developers; Copyright (c) 2014 The Rust Project Developers |
| glob | 0.3.3 | MIT OR Apache-2.0 | Copyright (c) 2014 The Rust Project Developers |
| hashbrown | 0.12.3 | MIT OR Apache-2.0 | Copyright (c) 2016 Amanieu d'Antras |
| hashbrown | 0.14.5 | MIT OR Apache-2.0 | Copyright (c) 2016 Amanieu d'Antras |
| hashbrown | 0.17.1 | MIT OR Apache-2.0 | Copyright (c) 2016 Amanieu d'Antras |
| hashlink | 0.9.1 | MIT OR Apache-2.0 | kyren |
| heck | 0.5.0 | MIT OR Apache-2.0 | Copyright (c) 2015 The Rust Project Developers |
| hex | 0.4.3 | MIT OR Apache-2.0 | Copyright (c) 2013-2014 The Rust Project Developers.; Copyright (c) 2015-2020 The rust-hex Developers |
| hound | 3.5.1 | Apache-2.0 | Ruud van Asseldonk |
| html5ever | 0.38.0 | MIT OR Apache-2.0 | Copyright (c) 2014 The html5ever Project Developers |
| http | 1.4.0 | MIT OR Apache-2.0 | Copyright 2017 http-rs authors |
| http-range | 0.1.5 | MIT | Copyright (c) 2016 Luka Zakrajšek |
| ico | 0.5.0 | MIT | Copyright (c) 2018 Matthew D. Steele |
| icu_collections | 2.2.0 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| icu_locale_core | 2.2.0 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| icu_normalizer | 2.2.0 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| icu_normalizer_data | 2.2.0 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| icu_properties | 2.2.0 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| icu_properties_data | 2.2.0 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| icu_provider | 2.2.0 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| ident_case | 1.0.1 | MIT/Apache-2.0 | Ted Driggs |
| idna | 1.1.0 | MIT OR Apache-2.0 | Copyright (c) 2013-2025 The rust-url developers |
| idna_adapter | 1.2.2 | Apache-2.0 OR MIT | Copyright (c) The rust-url developers |
| image | 0.25.10 | MIT OR Apache-2.0 | The image-rs Developers |
| indexmap | 1.9.3 | Apache-2.0 OR MIT | Copyright (c) 2016--2017 |
| indexmap | 2.14.0 | Apache-2.0 OR MIT | Copyright (c) 2016--2017 |
| infer | 0.19.0 | MIT | Copyright (c) 2019 Bojan |
| is_terminal_polyfill | 1.70.2 | MIT OR Apache-2.0 | Copyright (c) Individual contributors |
| itoa | 1.0.18 | MIT OR Apache-2.0 | David Tolnay |
| jiff | 0.2.24 | Unlicense OR MIT | Copyright (c) 2015 Andrew Gallant |
| jobserver | 0.1.34 | MIT OR Apache-2.0 | Copyright (c) 2014 Alex Crichton |
| json-patch | 3.0.1 | MIT/Apache-2.0 | Copyright (c) 2017 Ivan Dubrov |
| jsonptr | 0.6.3 | MIT OR Apache-2.0 | Copyright 2024 Chance Dinkins |
| keyboard-types | 0.7.0 | MIT OR Apache-2.0 | Copyright (c) 2017 Pyfisch |
| lewton | 0.10.2 | MIT OR Apache-2.0 | Copyright (c) 2016 est31 <MTest31@outlook.com> and contributors |
| libc | 0.2.186 | MIT OR Apache-2.0 | Copyright (c) The Rust Project Developers |
| libloading | 0.8.9 | ISC | Copyright © 2015, Simonas Kazlauskas |
| libsqlite3-sys | 0.30.1 | MIT | Copyright (c) 2014-2021 The rusqlite developers |
| litemap | 0.8.2 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| lock_api | 0.4.14 | MIT OR Apache-2.0 | Copyright (c) 2016 The Rust Project Developers |
| log | 0.4.29 | MIT OR Apache-2.0 | Copyright (c) 2014 The Rust Project Developers |
| markup5ever | 0.38.0 | MIT OR Apache-2.0 | Copyright (c) 2014 The html5ever Project Developers |
| memchr | 2.8.0 | Unlicense OR MIT | Copyright (c) 2015 Andrew Gallant |
| mime | 0.3.17 | MIT OR Apache-2.0 | Copyright (c) 2014 Sean McArthur |
| miniz_oxide | 0.8.9 | MIT OR Zlib OR Apache-2.0 | Copyright 2013-2014 RAD Game Tools and Valve Software; Copyright 2010-2014 Rich Geldreich and Tenacious Software LLC |
| mio | 1.2.0 | MIT | Copyright (c) 2014 Carl Lerche and other MIO contributors |
| moxcms | 0.8.1 | BSD-3-Clause OR Apache-2.0 | Copyright 2024 Radzivon Bartoshyk |
| muda | 0.19.1 | Apache-2.0 OR MIT | Copyright (c) 2022-2022 Tauri Programme within The Commons Conservancy |
| new_debug_unreachable | 1.0.6 | MIT | Copyright (c) 2015 Jonathan Reem |
| ntapi | 0.4.3 | Apache-2.0 OR MIT | MSxDOS |
| num-conv | 0.2.1 | MIT OR Apache-2.0 | Copyright (c) Jacob Pratt |
| num-traits | 0.2.19 | MIT OR Apache-2.0 | Copyright (c) 2014 The Rust Project Developers |
| nvml-wrapper | 0.10.0 | MIT OR Apache-2.0 | Cldfire |
| nvml-wrapper-sys | 0.8.0 | MIT OR Apache-2.0 | Cldfire |
| ogg | 0.8.0 | BSD-3-Clause | Copyright (c) 2016-2017 est31 <MTest31@outlook.com> and contributors; Copyright (c) 2002-2015 Xiph.org Foundation |
| once_cell | 1.21.4 | MIT OR Apache-2.0 | Aleksey Kladov |
| once_cell_polyfill | 1.70.2 | MIT OR Apache-2.0 | Copyright (c) Individual contributors |
| option-ext | 0.2.0 | MPL-2.0 | Simon Ochsenreither |
| parking_lot | 0.12.5 | MIT OR Apache-2.0 | Copyright (c) 2016 The Rust Project Developers |
| parking_lot_core | 0.9.12 | MIT OR Apache-2.0 | Copyright (c) 2016 The Rust Project Developers |
| percent-encoding | 2.3.2 | MIT OR Apache-2.0 | Copyright (c) 2013-2025 The rust-url developers |
| phf | 0.13.1 | MIT | Copyright (c) 2014-2022 Steven Fackler, Yuki Okushi |
| phf_codegen | 0.13.1 | MIT | Copyright (c) 2014-2022 Steven Fackler, Yuki Okushi |
| phf_generator | 0.13.1 | MIT | Copyright (c) 2014-2022 Steven Fackler, Yuki Okushi |
| phf_macros | 0.13.1 | MIT | Copyright (c) 2014-2022 Steven Fackler, Yuki Okushi |
| phf_shared | 0.13.1 | MIT | Copyright (c) 2014-2022 Steven Fackler, Yuki Okushi |
| pin-project-lite | 0.2.17 | Apache-2.0 OR MIT |  |
| pkg-config | 0.3.33 | MIT OR Apache-2.0 | Copyright (c) 2014 Alex Crichton |
| plist | 1.9.0 | MIT | Copyright (c) 2015 Edward Barnard |
| png | 0.17.16 | MIT OR Apache-2.0 | Copyright (c) 2015 nwin |
| png | 0.18.1 | MIT OR Apache-2.0 | Copyright (c) 2015 nwin |
| potential_utf | 0.1.5 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| powerfmt | 0.2.0 | MIT OR Apache-2.0 | Copyright 2023 Jacob Pratt et al. |
| precomputed-hash | 0.1.1 | MIT | Copyright (c) 2017 Emilio Cobos Álvarez |
| proc-macro2 | 1.0.106 | MIT OR Apache-2.0 | David Tolnay, Alex Crichton |
| pxfm | 0.1.29 | BSD-3-Clause OR Apache-2.0 | Copyright 2024 Radzivon Bartoshyk |
| quick-xml | 0.39.4 | MIT | Copyright (c) 2016 Johann Tuffe |
| quote | 1.0.45 | MIT OR Apache-2.0 | David Tolnay |
| raw-window-handle | 0.6.2 | MIT OR Apache-2.0 OR Zlib | Copyright (c) 2019 Osspial |
| rayon | 1.12.0 | MIT OR Apache-2.0 | Copyright (c) 2010 The Rust Project Developers |
| rayon-core | 1.13.0 | MIT OR Apache-2.0 | Copyright (c) 2010 The Rust Project Developers |
| ref-cast | 1.0.25 | MIT OR Apache-2.0 | David Tolnay |
| ref-cast-impl | 1.0.25 | MIT OR Apache-2.0 | David Tolnay |
| regex | 1.12.3 | MIT OR Apache-2.0 | Copyright (c) 2014 The Rust Project Developers |
| regex-automata | 0.4.14 | MIT OR Apache-2.0 | Copyright (c) 2014 The Rust Project Developers |
| regex-syntax | 0.8.10 | MIT OR Apache-2.0 | Copyright (c) 2014 The Rust Project Developers |
| rodio | 0.19.0 | MIT OR Apache-2.0 | Copyright 2015 Pierre Krieger |
| rusqlite | 0.32.1 | MIT | Copyright (c) 2014-2021 The rusqlite developers |
| rustc_version | 0.4.1 | MIT OR Apache-2.0 | Copyright (c) 2016 The Rust Project Developers |
| rustc-hash | 2.1.2 | Apache-2.0 OR MIT | The Rust Project Developers |
| same-file | 1.0.6 | Unlicense/MIT | Copyright (c) 2017 Andrew Gallant |
| schemars | 0.8.22 | MIT | Copyright (c) 2019 Graham Esau |
| schemars | 0.9.0 | MIT | Copyright (c) 2019 Graham Esau |
| schemars | 1.2.1 | MIT | Copyright (c) 2019 Graham Esau |
| schemars_derive | 0.8.22 | MIT | Copyright (c) 2019 Graham Esau |
| scopeguard | 1.2.0 | MIT OR Apache-2.0 | Copyright (c) 2016-2019 Ulrik Sverdrup "bluss" and scopeguard developers |
| selectors | 0.36.1 | MPL-2.0 | The Servo Project Developers |
| semver | 1.0.28 | MIT OR Apache-2.0 | David Tolnay |
| serde | 1.0.228 | MIT OR Apache-2.0 | Erick Tryzelaar, David Tolnay |
| serde_core | 1.0.228 | MIT OR Apache-2.0 | Erick Tryzelaar, David Tolnay |
| serde_derive | 1.0.228 | MIT OR Apache-2.0 | Erick Tryzelaar, David Tolnay |
| serde_derive_internals | 0.29.1 | MIT OR Apache-2.0 | Erick Tryzelaar, David Tolnay |
| serde_json | 1.0.149 | MIT OR Apache-2.0 | Erick Tryzelaar, David Tolnay |
| serde_repr | 0.1.20 | MIT OR Apache-2.0 | David Tolnay |
| serde_spanned | 1.1.1 | MIT OR Apache-2.0 | Copyright (c) Individual contributors |
| serde_with | 3.20.0 | MIT OR Apache-2.0 | Copyright (c) 2015 |
| serde_with_macros | 3.20.0 | MIT OR Apache-2.0 | Copyright (c) 2015 |
| serde-untagged | 0.1.9 | MIT OR Apache-2.0 | David Tolnay |
| serialize-to-javascript | 0.1.2 | MIT OR Apache-2.0 | Copyright (c) 2021 Chip Reed |
| serialize-to-javascript-impl | 0.1.2 | MIT OR Apache-2.0 | Copyright (c) 2021 Chip Reed |
| servo_arc | 0.4.3 | MIT OR Apache-2.0 | The Servo Project Developers |
| sha2 | 0.10.9 | MIT OR Apache-2.0 | Copyright (c) 2006-2009 Graydon Hoare; Copyright (c) 2009-2013 Mozilla Foundation |
| shlex | 1.3.0 | MIT OR Apache-2.0 | Copyright 2015 Nicholas Allegra (comex). |
| simd-adler32 | 0.3.9 | MIT | Copyright (c) [2021] [Marvin Countryman] |
| siphasher | 1.0.3 | MIT/Apache-2.0 | Copyright 2012-2016 The Rust Project Developers.; Copyright 2016-2026 Frank Denis. |
| smallvec | 1.15.1 | MIT OR Apache-2.0 | Copyright (c) 2018 The Servo Project Developers |
| socket2 | 0.6.3 | MIT OR Apache-2.0 | Copyright (c) 2014 Alex Crichton |
| softbuffer | 0.4.8 | MIT OR Apache-2.0 | Copyright 2022 Kirill Chibisov |
| stable_deref_trait | 1.2.1 | MIT OR Apache-2.0 | Copyright (c) 2017 Robert Grosse |
| static_assertions | 1.1.0 | MIT OR Apache-2.0 | Copyright (c) 2017 Nikolai Vazquez |
| string_cache | 0.9.0 | MIT OR Apache-2.0 | Copyright (c) 2012-2013 Mozilla Foundation |
| string_cache_codegen | 0.6.1 | MIT OR Apache-2.0 | Copyright (c) 2012-2013 Mozilla Foundation |
| strsim | 0.11.1 | MIT | Copyright (c) 2015 Danny Guo; Copyright (c) 2016 Titus Wormer <tituswormer@gmail.com> |
| syn | 2.0.117 | MIT OR Apache-2.0 | David Tolnay |
| synstructure | 0.13.2 | MIT | Copyright 2016 Nika Layzell |
| sysinfo | 0.32.1 | MIT | Copyright (c) 2015 Guillaume Gomez |
| tao | 0.35.2 | Apache-2.0 | Tauri Programme within The Commons Conservancy, The winit contributors |
| tauri | 2.11.1 | Apache-2.0 OR MIT | Copyright (c) 2017 - Present Tauri Apps Contributors |
| tauri-build | 2.6.1 | Apache-2.0 OR MIT | Copyright (c) 2017 - Present Tauri Apps Contributors |
| tauri-codegen | 2.6.1 | Apache-2.0 OR MIT | Copyright (c) 2017 - Present Tauri Apps Contributors |
| tauri-macros | 2.6.1 | Apache-2.0 OR MIT | Copyright (c) 2017 - Present Tauri Apps Contributors |
| tauri-plugin | 2.6.1 | Apache-2.0 OR MIT | Tauri Programme within The Commons Conservancy |
| tauri-plugin-autostart | 2.5.1 | Apache-2.0 OR MIT | Copyright (c) 2017 - Present Tauri Apps Contributors |
| tauri-runtime | 2.11.1 | Apache-2.0 OR MIT | Copyright (c) 2017 - Present Tauri Apps Contributors |
| tauri-runtime-wry | 2.11.1 | Apache-2.0 OR MIT | Copyright (c) 2017 - Present Tauri Apps Contributors |
| tauri-utils | 2.9.1 | Apache-2.0 OR MIT | Copyright (c) 2017 - Present Tauri Apps Contributors |
| tauri-winres | 0.3.6 | MIT | Copyright (c) 2023 - Present Tauri Apps Contributors; Copyright (c) 2016 Max Resch |
| tendril | 0.5.0 | MIT OR Apache-2.0 | Copyright (c) 2015 Keegan McAllister |
| thiserror | 1.0.69 | MIT OR Apache-2.0 | David Tolnay |
| thiserror | 2.0.18 | MIT OR Apache-2.0 | David Tolnay |
| thiserror-impl | 1.0.69 | MIT OR Apache-2.0 | David Tolnay |
| thiserror-impl | 2.0.18 | MIT OR Apache-2.0 | David Tolnay |
| time | 0.3.47 | MIT OR Apache-2.0 | Copyright (c) Jacob Pratt et al. |
| time-core | 0.1.8 | MIT OR Apache-2.0 | Copyright (c) Jacob Pratt et al. |
| time-macros | 0.2.27 | MIT OR Apache-2.0 | Copyright (c) Jacob Pratt et al. |
| tinystr | 0.8.3 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| tinyvec | 1.11.0 | Zlib OR Apache-2.0 OR MIT | Copyright (c) 2019 Daniel "Lokathor" Gee. |
| tinyvec_macros | 0.1.1 | MIT OR Apache-2.0 OR Zlib | Copyright 2020 Tomasz "Soveu" Marx |
| tokio | 1.52.3 | MIT | Copyright (c) Tokio Contributors |
| toml | 0.9.12+spec-1.1.0 | MIT OR Apache-2.0 | Copyright (c) Individual contributors |
| toml | 1.1.2+spec-1.1.0 | MIT OR Apache-2.0 | Copyright (c) Individual contributors |
| toml_datetime | 0.7.5+spec-1.1.0 | MIT OR Apache-2.0 | Copyright (c) Individual contributors |
| toml_datetime | 1.1.1+spec-1.1.0 | MIT OR Apache-2.0 | Copyright (c) Individual contributors |
| toml_parser | 1.1.2+spec-1.1.0 | MIT OR Apache-2.0 | Copyright (c) Individual contributors |
| toml_writer | 1.1.1+spec-1.1.0 | MIT OR Apache-2.0 | Copyright (c) Individual contributors |
| tracing | 0.1.44 | MIT | Copyright (c) 2019 Tokio Contributors |
| tracing-core | 0.1.36 | MIT | Copyright (c) 2019 Tokio Contributors |
| tray-icon | 0.23.1 | MIT OR Apache-2.0 | Copyright (c) 2022-2022 Tauri Programme within The Commons Conservancy |
| typeid | 1.0.3 | MIT OR Apache-2.0 | David Tolnay |
| typenum | 1.20.0 | MIT OR Apache-2.0 | Copyright 2014 Paho Lurie-Gregg |
| unic-char-property | 0.9.0 | MIT/Apache-2.0 | The UNIC Project Developers |
| unic-char-range | 0.9.0 | MIT/Apache-2.0 | The UNIC Project Developers |
| unic-common | 0.9.0 | MIT/Apache-2.0 | The UNIC Project Developers |
| unic-ucd-ident | 0.9.0 | MIT/Apache-2.0 | The UNIC Project Developers |
| unic-ucd-version | 0.9.0 | MIT/Apache-2.0 | The UNIC Project Developers |
| unicode-ident | 1.0.24 | (MIT OR Apache-2.0) AND Unicode-3.0 | Copyright © 1991-2023 Unicode, Inc. |
| unicode-segmentation | 1.13.2 | MIT OR Apache-2.0 | Copyright (c) 2015 The Rust Project Developers |
| url | 2.5.8 | MIT OR Apache-2.0 | Copyright (c) 2013-2025 The rust-url developers |
| urlpattern | 0.3.0 | MIT | Copyright (c) 2021 the Deno authors |
| utf-8 | 0.7.6 | MIT OR Apache-2.0 | Simon Sapin |
| utf8_iter | 1.0.4 | Apache-2.0 OR MIT | Henri Sivonen |
| utf8parse | 0.2.2 | Apache-2.0 OR MIT | Copyright (c) 2016 Joe Wilm |
| uuid | 1.23.1 | Apache-2.0 OR MIT | Copyright (c) 2014 The Rust Project Developers; Copyright (c) 2018 Ashley Mannix, Christopher Armstrong, Dylan DPC, Hunar Roop Kahlon |
| vcpkg | 0.2.15 | MIT/Apache-2.0 | Copyright (c) 2017 Jim McGrath |
| version_check | 0.9.5 | MIT/Apache-2.0 | Copyright (c) 2017-2018 Sergio Benitez |
| vswhom | 0.1.0 | MIT | Copyright (c) 2019 nabijaczleweli |
| vswhom-sys | 0.1.3 | MIT | Copyright (c) 2019 nabijaczleweli |
| walkdir | 2.5.0 | Unlicense/MIT | Copyright (c) 2015 Andrew Gallant |
| web_atoms | 0.2.4 | MIT OR Apache-2.0 | Copyright (c) 2014 The html5ever Project Developers |
| webview2-com | 0.38.2 | MIT |  |
| webview2-com-macros | 0.8.1 | MIT |  |
| webview2-com-sys | 0.38.2 | MIT |  |
| winapi | 0.3.9 | MIT/Apache-2.0 | Copyright (c) 2015-2018 The winapi-rs Developers |
| winapi-util | 0.1.11 | Unlicense OR MIT | Copyright (c) 2017 Andrew Gallant |
| window-vibrancy | 0.6.0 | Apache-2.0 OR MIT | Copyright (c) 2020-2022 Tauri Programme within The Commons Conservancy |
| windows | 0.54.0 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows | 0.57.0 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows | 0.58.0 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows | 0.61.3 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows_x86_64_msvc | 0.52.6 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows-collections | 0.2.0 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows-core | 0.54.0 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows-core | 0.57.0 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows-core | 0.58.0 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows-core | 0.61.2 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows-future | 0.2.1 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows-implement | 0.57.0 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows-implement | 0.58.0 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows-implement | 0.60.2 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows-interface | 0.57.0 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows-interface | 0.58.0 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows-interface | 0.59.3 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows-link | 0.1.3 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows-link | 0.2.1 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows-numerics | 0.2.0 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows-result | 0.1.2 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows-result | 0.2.0 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows-result | 0.3.4 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows-strings | 0.1.0 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows-strings | 0.4.2 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows-sys | 0.59.0 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows-sys | 0.61.2 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows-targets | 0.52.6 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows-threading | 0.1.0 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| windows-version | 0.1.7 | MIT OR Apache-2.0 | Copyright (c) Microsoft Corporation. |
| winnow | 0.7.15 | MIT |  |
| winnow | 1.0.3 | MIT |  |
| winreg | 0.10.1 | MIT | Copyright (c) 2015 Igor Shaula |
| winreg | 0.55.0 | MIT | Copyright (c) 2015 Igor Shaula |
| wrapcenum-derive | 0.4.1 | MIT/Apache-2.0 | Copyright (c) 2017 Jarek Samic |
| writeable | 0.6.3 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| wry | 0.55.1 | Apache-2.0 OR MIT | Copyright (c) 2020-2023 Ngo Iok Ui & Tauri Programme within The Commons Conservancy |
| yoke | 0.8.2 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| yoke-derive | 0.8.2 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| zerocopy | 0.8.48 | BSD-2-Clause OR Apache-2.0 OR MIT | Copyright 2023 The Fuchsia Authors |
| zerofrom | 0.1.8 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| zerofrom-derive | 0.1.7 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| zerotrie | 0.2.4 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| zerovec | 0.11.6 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| zerovec-derive | 0.11.3 | Unicode-3.0 | Copyright © 2020-2024 Unicode, Inc. |
| zmij | 1.0.21 | MIT | David Tolnay |

## Build and development tools (not shipped)

| Package | Version | Licence |
|---|---|---|
| @alloc/quick-lru | 5.2.0 | MIT |
| @babel/code-frame | 7.29.0 | MIT |
| @babel/compat-data | 7.29.3 | MIT |
| @babel/core | 7.29.0 | MIT |
| @babel/generator | 7.29.1 | MIT |
| @babel/helper-compilation-targets | 7.28.6 | MIT |
| @babel/helper-globals | 7.28.0 | MIT |
| @babel/helper-module-imports | 7.28.6 | MIT |
| @babel/helper-module-transforms | 7.28.6 | MIT |
| @babel/helper-plugin-utils | 7.28.6 | MIT |
| @babel/helper-string-parser | 7.27.1 | MIT |
| @babel/helper-validator-identifier | 7.28.5 | MIT |
| @babel/helper-validator-option | 7.27.1 | MIT |
| @babel/helpers | 7.29.2 | MIT |
| @babel/parser | 7.29.3 | MIT |
| @babel/plugin-transform-react-jsx-self | 7.27.1 | MIT |
| @babel/plugin-transform-react-jsx-source | 7.27.1 | MIT |
| @babel/template | 7.28.6 | MIT |
| @babel/traverse | 7.29.0 | MIT |
| @babel/types | 7.29.0 | MIT |
| @esbuild/win32-x64 | 0.21.5 | MIT |
| @jridgewell/gen-mapping | 0.3.13 | MIT |
| @jridgewell/remapping | 2.3.5 | MIT |
| @jridgewell/resolve-uri | 3.1.2 | MIT |
| @jridgewell/sourcemap-codec | 1.5.5 | MIT |
| @jridgewell/trace-mapping | 0.3.31 | MIT |
| @nodelib/fs.scandir | 2.1.5 | MIT |
| @nodelib/fs.stat | 2.0.5 | MIT |
| @nodelib/fs.walk | 1.2.8 | MIT |
| @rolldown/pluginutils | 1.0.0-beta.27 | MIT |
| @rollup/rollup-win32-x64-gnu | 4.60.3 | MIT |
| @rollup/rollup-win32-x64-msvc | 4.60.3 | MIT |
| @tauri-apps/cli | 2.11.1 | Apache-2.0 OR MIT |
| @tauri-apps/cli-win32-x64-msvc | 2.11.1 | Apache-2.0 OR MIT |
| @types/babel__core | 7.20.5 | MIT |
| @types/babel__generator | 7.27.0 | MIT |
| @types/babel__template | 7.4.4 | MIT |
| @types/babel__traverse | 7.28.0 | MIT |
| @types/estree | 1.0.8 | MIT |
| @types/prop-types | 15.7.15 | MIT |
| @types/react | 18.3.28 | MIT |
| @types/react-dom | 18.3.7 | MIT |
| @vitejs/plugin-react | 4.7.0 | MIT |
| any-promise | 1.3.0 | MIT |
| anymatch | 3.1.3 | ISC |
| arg | 5.0.2 | MIT |
| autoprefixer | 10.5.0 | MIT |
| baseline-browser-mapping | 2.10.29 | Apache-2.0 |
| binary-extensions | 2.3.0 | MIT |
| braces | 3.0.3 | MIT |
| browserslist | 4.28.2 | MIT |
| camelcase-css | 2.0.1 | MIT |
| caniuse-lite | 1.0.30001792 | CC-BY-4.0 |
| chokidar | 3.6.0 | MIT |
| commander | 4.1.1 | MIT |
| convert-source-map | 2.0.0 | MIT |
| cssesc | 3.0.0 | MIT |
| csstype | 3.2.3 | MIT |
| debug | 4.4.3 | MIT |
| didyoumean | 1.2.2 | Apache-2.0 |
| dlv | 1.1.3 | MIT |
| electron-to-chromium | 1.5.355 | ISC |
| es-errors | 1.3.0 | MIT |
| esbuild | 0.21.5 | MIT |
| escalade | 3.2.0 | MIT |
| fast-glob | 3.3.3 | MIT |
| fastq | 1.20.1 | ISC |
| fdir | 6.5.0 | MIT |
| fill-range | 7.1.1 | MIT |
| fraction.js | 5.3.4 | MIT |
| function-bind | 1.1.2 | MIT |
| gensync | 1.0.0-beta.2 | MIT |
| glob-parent | 5.1.2 | ISC |
| glob-parent | 6.0.2 | ISC |
| hasown | 2.0.3 | MIT |
| is-binary-path | 2.1.0 | MIT |
| is-core-module | 2.16.2 | MIT |
| is-extglob | 2.1.1 | MIT |
| is-glob | 4.0.3 | MIT |
| is-number | 7.0.0 | MIT |
| jiti | 1.21.7 | MIT |
| jsesc | 3.1.0 | MIT |
| json5 | 2.2.3 | MIT |
| lilconfig | 3.1.3 | MIT |
| lines-and-columns | 1.2.4 | MIT |
| lru-cache | 5.1.1 | ISC |
| merge2 | 1.4.1 | MIT |
| micromatch | 4.0.8 | MIT |
| ms | 2.1.3 | MIT |
| mz | 2.7.0 | MIT |
| nanoid | 3.3.12 | MIT |
| node-releases | 2.0.44 | MIT |
| normalize-path | 3.0.0 | MIT |
| object-assign | 4.1.1 | MIT |
| object-hash | 3.0.0 | MIT |
| path-parse | 1.0.7 | MIT |
| picocolors | 1.1.1 | ISC |
| picomatch | 2.3.2 | MIT |
| picomatch | 4.0.4 | MIT |
| pify | 2.3.0 | MIT |
| pirates | 4.0.7 | MIT |
| postcss | 8.5.14 | MIT |
| postcss-import | 15.1.0 | MIT |
| postcss-js | 4.1.0 | MIT |
| postcss-load-config | 6.0.1 | MIT |
| postcss-nested | 6.2.0 | MIT |
| postcss-selector-parser | 6.1.2 | MIT |
| postcss-value-parser | 4.2.0 | MIT |
| queue-microtask | 1.2.3 | MIT |
| react-refresh | 0.17.0 | MIT |
| read-cache | 1.0.0 | MIT |
| readdirp | 3.6.0 | MIT |
| resolve | 1.22.12 | MIT |
| reusify | 1.1.0 | MIT |
| rollup | 4.60.3 | MIT |
| run-parallel | 1.2.0 | MIT |
| semver | 6.3.1 | ISC |
| source-map-js | 1.2.1 | BSD-3-Clause |
| sucrase | 3.35.1 | MIT |
| supports-preserve-symlinks-flag | 1.0.0 | MIT |
| tailwindcss | 3.4.19 | MIT |
| thenify | 3.3.1 | MIT |
| thenify-all | 1.6.0 | MIT |
| tinyglobby | 0.2.16 | MIT |
| to-regex-range | 5.0.1 | MIT |
| ts-interface-checker | 0.1.13 | Apache-2.0 |
| typescript | 5.9.3 | Apache-2.0 |
| update-browserslist-db | 1.2.3 | MIT |
| util-deprecate | 1.0.2 | MIT |
| vite | 5.4.21 | MIT |
| yallist | 3.1.1 | ISC |
