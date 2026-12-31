.PHONY: all fetch-sources builder dictionaries licenses build verify-paths test pages-preview publish pages-deploy-gh clean

LOCALES := de-DE en-GB en-US es-ES fr-FR it-IT pt-PT sr-Latn-RS sr-Cyrl-RS tr-TR
DAWGS := $(addsuffix .dawg,$(addprefix public/dicts/,$(LOCALES)))

all: fetch-sources dictionaries licenses build verify-paths test

fetch-sources:
	node tools/scripts/fetch-sources.mjs

builder: tools/dawg-builder/target/release/dawg-builder

tools/dawg-builder/target/release/dawg-builder: tools/dawg-builder/Cargo.toml $(wildcard tools/dawg-builder/src/*.rs)
	cd tools/dawg-builder && cargo build --release

dictionaries: fetch-sources $(DAWGS)

public/dicts/%.dawg: config/locales/%.yaml tools/dawg-builder/target/release/dawg-builder
	mkdir -p public/dicts
	./tools/dawg-builder/target/release/dawg-builder \
		--config config/locales/$*.yaml \
		--dic tools/sources/$*.dic \
		--aff tools/sources/$*.aff \
		--freq tools/sources/$*.freq.txt \
		--output $@ \
		--max-len 10

licenses: fetch-sources LICENSES.md

LICENSES.md: tools/scripts/generate-licenses.mjs $(wildcard tools/sources/*.LICENSE)
	node tools/scripts/generate-licenses.mjs

build: dictionaries licenses
	npx tsc --noEmit
	npx vite build

verify-paths: build
	node tools/scripts/verify-paths.mjs

test: dictionaries
	npx vitest run

pages-preview: verify-paths
	npx vite preview --port 4173 --strictPort

publish: all
	git push origin master --tags

pages-deploy-gh: all
	cp LICENSES.md dist/LICENSES.md
	npx --yes gh-pages -d dist -m "Deploy LexiNum PWA to GitHub Pages"

clean:
	rm -rf dist public/dicts/*.dawg LICENSES.md
	cd tools/dawg-builder && cargo clean
