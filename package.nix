# SPDX-License-Identifier: AGPL-3.0-or-later
# Always Delicious With Sona. Copyright (C) 2026 Carol and Josh (jhdrummer3).
{ lib, stdenv, gjs, gtk3, gobject-introspection, wrapGAppsHook3, gst_all_1, at-spi2-core
, gsettings-desktop-schemas, python3, espeak-ng, procps }:

stdenv.mkDerivation {
  pname = "sona-recipe";
  version = "1.4.0";
  src = lib.cleanSource ./.;
  nativeBuildInputs = [ wrapGAppsHook3 gobject-introspection ];
  buildInputs = [ gjs gtk3 at-spi2-core gsettings-desktop-schemas gst_all_1.gstreamer gst_all_1.gst-plugins-base gst_all_1.gst-plugins-good ];
  dontBuild = true;
  installPhase = ''
    runHook preInstall
    d=$out/share/sona-recipe
    mkdir -p $d/www $d/linux $out/bin
    cp www/recipe_data.js www/extra_data.js www/recipes.js www/sounds.js $d/www/
    cp linux/main.js linux/makesounds.js linux/speak_helper.py linux/app_voices.py $d/linux/
    cat > $out/bin/sona-recipe <<SH
    #!${stdenv.shell}
    exec ${gjs}/bin/gjs $d/linux/main.js "\$@"
    SH
    chmod +x $out/bin/sona-recipe
    install -Dm644 data/org.sona.Recipe.desktop $out/share/applications/org.sona.Recipe.desktop
    install -Dm644 data/org.sona.Recipe.svg $out/share/icons/hicolor/scalable/apps/org.sona.Recipe.svg
    runHook postInstall
  '';
  preFixup = ''
    gappsWrapperArgs+=(--prefix PATH : ${lib.makeBinPath [ python3 espeak-ng procps gjs ]})
  '';
  meta = {
    description = "Always Delicious With Sona: recipes for blind and sighted cooks";
    license = lib.licenses.agpl3Plus;
    mainProgram = "sona-recipe";
    platforms = lib.platforms.linux;
  };
}
