.PHONY: test test-backend test-frontend coverage run dev docker

test: test-backend test-frontend

test-backend:
	cd backend && go vet ./... && go test -race ./...

test-frontend:
	cd frontend && npm run lint && npm test && npm run build

coverage:
	mkdir -p docs/coverage
	cd backend && go test -race -coverprofile=coverage.out ./... && go tool cover -func=coverage.out > ../docs/coverage/backend.txt
	cd frontend && npm run coverage
	cp frontend/coverage/coverage.txt docs/coverage/frontend.txt

run:
	cd backend && go run ./cmd/server

dev:
	cd frontend && npm run dev

docker:
	docker build -t calculator .
	docker run --rm -p 8080:8080 calculator
