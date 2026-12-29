set -e
rm -rf www && mkdir www
cp -r index.html assets content css dist font icons lib themes favicon.png icon.png manifest.webmanifest www/
rm -f www/dist/*.map www/dist/esbuild-metafile.json
cp android-wrap/perangkat.js www/
echo "window.APP={build:${BUILD:-0},repo:'${GITHUB_REPOSITORY:-}'}" > www/versi.js
sed -i 's#<head>#<head><script src="versi.js"></script><script src="perangkat.js"></script>#' www/index.html
