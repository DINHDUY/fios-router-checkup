.PHONY: install dev build check test clean tools-test tools-build tools-executable

HOST_TRIPLE := $(shell rustc -vV | sed -n 's/^host: //p')
SIDECAR_EXT := $(if $(findstring windows,$(HOST_TRIPLE)),.exe,)

install:
	npm install

dev: tools-executable
	npm run tauri dev

build: tools-executable
	npm run tauri build

check:
	npm run build
	cd src-tauri && cargo check

test:
	npm test
	cd tools && uv run --locked --group dev python -m pytest tests/ -q
	$(MAKE) tools-executable
	cd src-tauri && cargo test

tools-test:
	cd tools && uv run --locked --group dev python -m pytest tests/ -q

tools-build:
	cd tools && uv build

tools-executable:
	mkdir -p tools/build
	cd tools && uv run --locked --group dev python -m PyInstaller --noconfirm --onefile --noupx --specpath build --collect-all playwright --add-data "$(CURDIR)/tools/src/g3100_audit/verizon-fios-root-ca.pem:g3100_audit" --name audit-sidecar src/g3100_audit/__main__.py
	mkdir -p src-tauri/binaries
	cp "tools/dist/audit-sidecar$(SIDECAR_EXT)" "src-tauri/binaries/audit-sidecar-$(HOST_TRIPLE)$(SIDECAR_EXT)"

clean:
	rm -rf dist src-tauri/target tools/build tools/dist tools/.venv tools/.pytest_cache
