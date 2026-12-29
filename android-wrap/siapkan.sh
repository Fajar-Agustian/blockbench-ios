set -e
rm -rf www && mkdir www
cp -r index.html assets content css dist font icons lib themes favicon.png icon.png manifest.webmanifest www/
rm -f www/dist/*.map www/dist/esbuild-metafile.json
cp android-wrap/simpan.js www/
sed -i 's#<head>#<head><script src="simpan.js"></script>#' www/index.html
