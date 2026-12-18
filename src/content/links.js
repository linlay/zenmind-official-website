import { brand } from './site.js';

export const githubUrl = brand.repository;
export const deployRepoUrl = `${githubUrl}-deploy`;
export const docsBaseUrl = `${githubUrl}/blob/main/docs`;

export const marketLinks = {
  zh: '/market/',
  en: '/market/?lang=en',
};

export const externalLinks = {
  github: githubUrl,
  deployDocs: deployRepoUrl,
  deployRepo: deployRepoUrl,
  architecture: `${docsBaseUrl}/architecture.md`,
  agwui: `${docsBaseUrl}/agwui.md`,
  models: `${docsBaseUrl}/models.md`,
  mobile: `${docsBaseUrl}/mobile.md`,
  openAiNews: 'https://openai.com/news/',
  googleAiBlog: 'https://blog.google/technology/ai/',
  anthropicNews: 'https://www.anthropic.com/news',
  nvidiaAiNews: 'https://nvidianews.nvidia.com/news',
};
