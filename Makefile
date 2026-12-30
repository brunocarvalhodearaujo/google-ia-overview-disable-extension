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
FILES   := manifest.json src/index.js icons LICENSE README.md
ZIP     := $(DIST)/$(NAME)-chrome-$(VERSION).zip
# Team de desenvolvimento usado para assinar app e extensão (veja: security find-identity -v -p codesigning)
DEV_TEAM ?= 94RZTWNLX8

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
	fi;
	@mkdir -p $(BUILD)
	@# O empacotador aborta se o destino já existir; remova-o para regenerar.
	rm -rf $(BUILD)/safari $(BUILD)/safari-src
	@# Staging: o empacotador copia TODOS os arquivos do diretório de origem,
	@# então montamos apenas o que a extensão realmente precisa.
	mkdir -p $(BUILD)/safari-src/src
	cp manifest.json $(BUILD)/safari-src/manifest.json
	cp src/index.js $(BUILD)/safari-src/src/index.js
	cp -R icons $(BUILD)/safari-src/icons
	xcrun safari-web-extension-packager \
		--macos-only \
		--app-name "$(NAME)" \
		--bundle-identifier "com.brunocarvalhodearaujo.$(NAME)" \
		--swift \
		--project-location $(BUILD)/safari \
		--copy-resources \
		--no-open \
		--no-prompt \
		$(BUILD)/safari-src </dev/null
	@# Sem DEVELOPMENT_TEAM nos dois targets, a extensão é assinada ad-hoc e o
	@# build falha em ValidateEmbeddedBinary (certificado diferente do app pai).
	@perl -0777 -pi -e 's/("CODE_SIGN_STYLE": "Automatic",\n\s*)/$$1"DEVELOPMENT_TEAM": "'$(DEV_TEAM)'",\n/g' \
		"$(BUILD)/safari/$(NAME)/$(NAME).xcodeproj/project.xcproj"
	@echo "Projeto Xcode gerado em $(BUILD)/safari."
	@echo "Depois: abra o projeto no Xcode e clique em Run; no Safari, habilite em Ajustes > Extensões."

clean:
	rm -rf $(DIST) $(BUILD) icons
