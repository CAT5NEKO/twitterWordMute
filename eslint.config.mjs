const noCommentsRule = {
  meta: {
    type: "problem",
    docs: {
      description: "Disallow comments in source files",
    },
    schema: [],
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          context.report({
            loc: comment.loc,
            message: "Comments are not allowed.",
          });
        }
      },
    };
  },
};

export default [
  {
    files: [
      "src/**/*.js",
      "test/**/*.js",
      "support/**/*.js",
      "experiments/**/*.js",
      "*.mjs",
    ],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
    },
    plugins: {
      local: {
        rules: {
          "no-comments": noCommentsRule,
        },
      },
    },
    rules: {
      "local/no-comments": "error",
      "no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "no-empty": ["error", { allowEmptyCatch: true }],
      "no-undef": "off",
    },
  },
];
