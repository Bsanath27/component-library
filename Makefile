.PHONY: install run dev build start lint

install:
	npm ci

run: dev

dev:
	npm run dev

build:
	npm run build

start:
	npm run start

lint:
	npm run lint
