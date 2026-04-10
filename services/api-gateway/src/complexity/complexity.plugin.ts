import { ApolloServerPlugin, GraphQLRequestListener } from '@apollo/server';
import { GraphQLError } from 'graphql';

/**
 * Apollo Server plugin for query depth and complexity analysis.
 * Rejects queries that exceed configured limits.
 */
export function complexityPlugin(options: { maxDepth: number; maxComplexity: number }): ApolloServerPlugin {
  return {
    async requestDidStart(): Promise<GraphQLRequestListener<any>> {
      return {
        async didResolveOperation(requestContext) {
          const { document } = requestContext;
          if (!document) return;

          const depth = calculateDepth(document);
          if (depth > options.maxDepth) {
            throw new GraphQLError(
              `Query depth ${depth} exceeds maximum allowed depth of ${options.maxDepth}`,
              {
                extensions: {
                  code: 'QUERY_TOO_COMPLEX',
                  maxDepth: options.maxDepth,
                  actualDepth: depth,
                },
              },
            );
          }

          const complexity = estimateComplexity(document);
          if (complexity > options.maxComplexity) {
            throw new GraphQLError(
              `Query complexity ${complexity} exceeds maximum allowed complexity of ${options.maxComplexity}`,
              {
                extensions: {
                  code: 'QUERY_TOO_COMPLEX',
                  maxComplexity: options.maxComplexity,
                  actualComplexity: complexity,
                },
              },
            );
          }
        },
      };
    },
  };
}

function calculateDepth(document: any, maxDepth = 0): number {
  function visit(node: any, depth: number): number {
    if (!node) return depth;

    let max = depth;

    if (node.selectionSet?.selections) {
      for (const selection of node.selectionSet.selections) {
        const childDepth = visit(selection, depth + 1);
        if (childDepth > max) max = childDepth;
      }
    }

    return max;
  }

  let maxFound = 0;
  for (const def of document.definitions || []) {
    const d = visit(def, 0);
    if (d > maxFound) maxFound = d;
  }

  return maxFound;
}

function estimateComplexity(document: any): number {
  function visit(node: any): number {
    if (!node) return 0;

    let complexity = 0;

    if (node.selectionSet?.selections) {
      for (const selection of node.selectionSet.selections) {
        // Each field costs 1, connection fields cost more
        let fieldCost = 1;

        // Check for pagination arguments (first, last) — multiply by that value
        if (selection.arguments) {
          for (const arg of selection.arguments) {
            if ((arg.name.value === 'first' || arg.name.value === 'last') && arg.value?.value) {
              fieldCost = parseInt(arg.value.value, 10) || 1;
            }
          }
        }

        complexity += fieldCost + visit(selection);
      }
    }

    return complexity;
  }

  let total = 0;
  for (const def of document.definitions || []) {
    total += visit(def);
  }

  return total;
}
