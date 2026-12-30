# Gera os pacotes da extensão a partir dos arquivos-fonte.
#
# Uso:
#   make            ícones + zip do Chrome + projeto Xcode do Safari (se houver Xcode)
#   make icons      regenera os ícones PNG em icons/
#   make chrome     gera dist/<nome>-chrome-<versão>.zip
#   make safari     empacota para Safari via xcrun (requer macOS + Xcode)
#   make clean      remove dist/, build/ e ícones gerados
#
# A versão vem de manifest.json.

NAME    := google-ia-overview-blocker
VERSION := $(shell python3 -c "import json; print(json.load(open('manifest.json'))['version'])")
DIST    := dist
BUILD   := build
FILES   := manifest.json content.js icons LICENSE README.md
ZIP     := $(DIST)/$(NAME)-chrome-$(VERSION).zip

.PHONY: all icons chrome safari clean

all: icons chrome
	@if command -v xcrun >/dev/null 2>&1; then \
		$(MAKE) safari </dev/null || echo "Aviso: empacotamento Safari falhou (requer macOS + Xcode completos)."; \
	fi

icons:
	python3 tools/generate_icons.py

chrome: $(ZIP)

$(ZIP): $(FILES)
	@mkdir -p $(DIST)
	rm -f $@
	zip -qr "$@" $(FILES)
	@echo "Pacote Chrome criado: $@"

safari:
	@if ! command -v xcrun >/dev/null 2>&1; then \
		echo "xcrun não encontrado. Instale o Xcode (ou xcode-select --install) e tente de novo."; \
		exit 1; \
	fi
	@mkdir -p $(BUILD)
	xcrun safari-web-extension-packager \
		--macos-only \
		--app-name "$(NAME)" \
		--bundle-identifier "com.bruno.$(NAME)" \
		--swift \
		--project-location $(BUILD)/safari \
		--no-open \
		--no-prompt \
		. </dev/null
	@echo "Projeto Xcode gerado em $(BUILD)/safari — abra-o e clique em Run para instalar no Safari."

clean:
	rm -rf $(DIST) $(BUILD) icons