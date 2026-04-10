#!/bin/bash
set -e

echo "📡 Generating TypeScript definitions from .proto files..."

PROTO_DIR="./protos"
OUT_DIR="./packages/shared-types/src/generated"

mkdir -p "$OUT_DIR"

for proto_file in "$PROTO_DIR"/*.proto; do
  filename=$(basename "$proto_file" .proto)
  echo "  → Generating $filename..."

  npx grpc_tools_node_protoc \
    --ts_out="$OUT_DIR" \
    --grpc_out="$OUT_DIR" \
    --plugin=protoc-gen-grpc=./node_modules/.bin/grpc_tools_node_protoc_plugin \
    -I "$PROTO_DIR" \
    "$proto_file" 2>/dev/null || echo "    (skipped — install grpc-tools for proto generation)"
done

echo "✅ Proto generation complete!"
