import { Evidence, EvaluationCheck } from './types';

export function evaluateEvidence(evidence: Evidence): EvaluationCheck[] {
  const checks: EvaluationCheck[] = [];

  // 1. Technical Access
  const robotsLines = evidence.technical.robotsTxt?.content?.split('\n') || [];
  const blockedBots = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'Perplexity-User', 'ClaudeBot', 'Claude-Web', 'Google-Extended', 'CCBot', 'Amazonbot', 'Bytespider'].filter(bot =>
    robotsLines.some(line => line.toLowerCase().includes(bot.toLowerCase()) && line.toLowerCase().includes('disallow'))
  );

  if (blockedBots.length > 0) {
    checks.push({
      id: 'robots-txt-bots',
      category: 'Technical Access',
      status: 'fail',
      impact: 'high',
      effort: 'low',
      evidence: `robots.txt contains disallow rules for: ${blockedBots.join(', ')}`,
      recommendation: `Remove the Disallow rules for ${blockedBots.join(', ')} in your robots.txt to allow AI answer engines to crawl your content.`,
      title: 'AI Crawler Access'
    });
  } else {
    checks.push({
      id: 'robots-txt-bots',
      category: 'Technical Access',
      status: 'pass',
      impact: 'high',
      effort: 'low',
      evidence: `robots.txt (${robotsLines.length} lines) does not block major AI crawlers.`,
      recommendation: `Since robots.txt (${robotsLines.length} lines) does not block major AI crawlers, maintain this open access.`,
      title: 'AI Crawler Access'
    });
  }

  // llms.txt
  if (evidence.technical.llmsTxt?.status === 200) {
    checks.push({
      id: 'llms-txt',
      category: 'Technical Access',
      status: 'pass',
      impact: 'med',
      effort: 'low',
      evidence: `/llms.txt found (${evidence.technical.llmsTxt.content?.length} bytes)`,
      recommendation: `Since a valid /llms.txt was found (${evidence.technical.llmsTxt.content?.length} bytes), maintain it to guide AI models.`,
      title: 'llms.txt Presence'
    });
  } else {
    checks.push({
      id: 'llms-txt',
      category: 'Technical Access',
      status: 'warn',
      impact: 'low',
      effort: 'low',
      evidence: `No /llms.txt found (HTTP ${evidence.technical.llmsTxt?.status})`,
      recommendation: `Since /llms.txt returned HTTP ${evidence.technical.llmsTxt?.status}, add an /llms.txt file at the root to explicitly summarize your site's structure for AI crawlers.`,
      title: 'llms.txt Presence'
    });
  }

  // JS Rendering check (Empty Shell)
  const rawHtml = evidence.technical.rawHtml || '';
  const bodyMatch = rawHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const bodyText = bodyMatch ? bodyMatch[1].replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<[^>]+>/g, '').trim() : '';

  if (bodyText.length < 200 && rawHtml.includes('<script')) {
    checks.push({
      id: 'js-rendering-shell',
      category: 'Technical Access',
      status: 'fail',
      impact: 'high',
      effort: 'high',
      evidence: `Raw HTML body contains only ${bodyText.length} characters of visible text. Indicates a JS shell.`,
      recommendation: `Because the raw HTML payload contains only ${bodyText.length} characters of text within a <script>-heavy shell, implement Server-Side Rendering (SSR) or dynamic rendering for AI bots.`,
      title: 'JS-Rendering Shell Detection'
    });
  } else {
    checks.push({
      id: 'js-rendering-shell',
      category: 'Technical Access',
      status: 'pass',
      impact: 'high',
      effort: 'med',
      evidence: `Raw HTML body contains ${bodyText.length} characters of visible text. Primary content is present in the server response.`,
      recommendation: `Since the raw HTML contains ${bodyText.length} characters of visible text, continue serving primary content directly.`,
      title: 'JS-Rendering Shell Detection'
    });
  }

  // 2. Schema / Structured Data
  const schemaTypes = evidence.schema.jsonLd.map(s => s['@type']);
  const highValueTypes = ['Organization', 'Product', 'FAQPage', 'Article', 'HowTo', 'BreadcrumbList', 'Review', 'WebSite', 'LocalBusiness'];
  const foundHighValue = schemaTypes.filter(t => highValueTypes.includes(t));

  if (foundHighValue.length > 0) {
    checks.push({
      id: 'schema-high-value',
      category: 'Schema / Structured Data',
      status: 'pass',
      impact: 'high',
      effort: 'med',
      evidence: `Found ${foundHighValue.length} high-value schema types: ${foundHighValue.join(', ')}.`,
      recommendation: `Since high-value schemas (${foundHighValue.join(', ')}) were found, ensure their properties remain fully populated.`,
      title: 'Structured Data Presence'
    });
  } else {
    checks.push({
      id: 'schema-high-value',
      category: 'Schema / Structured Data',
      status: 'fail',
      impact: 'high',
      effort: 'med',
      evidence: `No high-value schema types found (Organization, Product, FAQPage, etc.). Found: ${schemaTypes.length > 0 ? schemaTypes.join(', ') : 'None'}.`,
      recommendation: `Because only [${schemaTypes.length > 0 ? schemaTypes.join(', ') : 'None'}] schemas were found, implement high-value JSON-LD schema (e.g., Organization, FAQPage) to explicitly declare entities to answer engines.`,
      title: 'Structured Data Presence'
    });
  }

  // 3. Content Structure
  const questionH2s = evidence.content.h2.filter(h => h.includes('?'));
  if (questionH2s.length > 0) {
    checks.push({
      id: 'content-question-headings',
      category: 'Content Structure',
      status: 'pass',
      impact: 'med',
      effort: 'low',
      evidence: `Found ${questionH2s.length} H2s phrased as questions (e.g., "${questionH2s[0]}").`,
      recommendation: `Since ${questionH2s.length} H2s are phrased as questions, continue using question-form headings.`,
      title: 'Question-Form Headings'
    });
  } else {
    checks.push({
      id: 'content-question-headings',
      category: 'Content Structure',
      status: 'warn',
      impact: 'med',
      effort: 'low',
      evidence: `No H2 headings contain question marks. Found: ${evidence.content.h2.slice(0, 2).join(', ')}...`,
      recommendation: `Because none of the discovered H2 headings (${evidence.content.h2.slice(0, 2).join(', ')}...) contain question marks, rephrase some into direct questions to match natural language queries.`,
      title: 'Question-Form Headings'
    });
  }

  // Statistics
  if (evidence.content.statistics.length > 0) {
    checks.push({
      id: 'content-statistics',
      category: 'Content Structure',
      status: 'pass',
      impact: 'low',
      effort: 'low',
      evidence: `Found ${evidence.content.statistics.length} statistics/data points (e.g., ${evidence.content.statistics.join(', ')}).`,
      recommendation: `Since ${evidence.content.statistics.length} statistics were found (e.g. ${evidence.content.statistics[0]}), keep citing concrete data.`,
      title: 'Named Statistics'
    });
  } else {
    checks.push({
      id: 'content-statistics',
      category: 'Content Structure',
      status: 'warn',
      impact: 'low',
      effort: 'med',
      evidence: `No distinct statistical figures (%, $) detected in the main text.`,
      recommendation: `Because no distinct statistical figures (%, $) were detected in the main text, include specific named statistics to increase the likelihood of AI citation.`,
      title: 'Named Statistics'
    });
  }

  // 4. Authority / Entity
  // Wikipedia
  let confidentMatch = false;
  if (evidence.authority.wikidataHit?.officialWebsites?.length > 0) {
    try {
      const auditHost = new URL(evidence.url).hostname.replace('www.', '');
      confidentMatch = evidence.authority.wikidataHit.officialWebsites.some((siteUrl: string) => {
        try {
          return new URL(siteUrl).hostname.replace('www.', '') === auditHost;
        } catch (e) { return false; }
      });
    } catch (e) { }
  }

  // Reverse / sameAs check
  let confidentSameAsMatch = false;
  const siteSameAs = evidence.authority.siteSameAs || [];
  const wikiTitle = evidence.authority.wikipediaHit?.title || evidence.authority.wikidataHit?.wikiTitle;
  const qid = evidence.authority.wikidataHit?.id;

  if (siteSameAs.length > 0) {
    confidentSameAsMatch = siteSameAs.some((sameAsUrl: string) => {
      // 1. Check Wikipedia title match
      if (wikiTitle) {
        const normalizedSameAs = decodeURIComponent(sameAsUrl).toLowerCase().replace(/_/g, ' ');
        const normalizedTitle = wikiTitle.toLowerCase().replace(/_/g, ' ');
        if (normalizedSameAs.includes(`wikipedia.org/wiki/${normalizedTitle}`) ||
            normalizedSameAs.endsWith(`/wiki/${normalizedTitle}`)) {
          return true;
        }
      }
      
      // 2. Check Wikidata Qid match
      if (qid) {
        const normalizedSameAs = sameAsUrl.toLowerCase().trim();
        const normalizedQid = qid.toLowerCase();
        if (normalizedSameAs.includes(`wikidata.org/entity/${normalizedQid}`) ||
            normalizedSameAs.includes(`wikidata.org/wiki/${normalizedQid}`)) {
          return true;
        }
        const wikiQidPattern = new RegExp(`/wiki/${normalizedQid}(/|\\?|#|$)`);
        if (wikiQidPattern.test(normalizedSameAs)) {
          return true;
        }
      }
      
      return false;
    });
  }

  const entityFound = !!(evidence.authority.wikipediaHit || evidence.authority.wikidataHit);
  const isConfident = confidentMatch || confidentSameAsMatch;

  if (entityFound && isConfident) {
    const entityName = evidence.authority.wikipediaHit?.title
      || evidence.authority.wikidataHit?.wikiTitle
      || evidence.authority.wikidataHit?.label
      || evidence.authority.derivedBrandName;
      
    checks.push({
      id: 'authority-wikipedia',
      category: 'Authority / Entity',
      status: 'pass',
      impact: 'high',
      effort: 'high',
      evidence: `Found entity "${entityName}" with verified backlink or sameAs verification to ${evidence.url}.`,
      recommendation: `Since the verified entity "${entityName}" correctly links back to your site or is verified via sameAs, maintain this Knowledge Graph presence.`,
      title: 'Verified Entity'
    });
  } else if (entityFound) {
    const entityName = evidence.authority.wikipediaHit?.title
      || evidence.authority.wikidataHit?.wikiTitle
      || evidence.authority.wikidataHit?.label
      || evidence.authority.derivedBrandName;
      
    checks.push({
      id: 'authority-wikipedia',
      category: 'Authority / Entity',
      status: 'manual',
      impact: 'high',
      effort: 'high',
      evidence: `Found entity for "${entityName}", but official website URL or sameAs was not confidently verified.`,
      recommendation: `Verify if the entity page for "${entityName}" correctly links back to ${evidence.url} as its official website.`,
      title: 'Unverified Entity (Low Confidence)'
    });
  } else {
    checks.push({
      id: 'authority-wikipedia',
      category: 'Authority / Entity',
      status: 'manual',
      impact: 'high',
      effort: 'high',
      evidence: `No confident search hit found for derived brand "${evidence.authority.derivedBrandName}".`,
      recommendation: `Search manually to verify if a Wikipedia or Wikidata entity exists for "${evidence.authority.derivedBrandName}" and links back to ${evidence.url}.`,
      title: 'Wikipedia Entity (Low Confidence)'
    });
  }

  // 5. AI Visibility
  if (!evidence.aiVisibility.isGrounded) {
    checks.push({
      id: 'ai-visibility-grounded',
      category: 'AI Visibility',
      status: 'unavailable',
      impact: 'med',
      effort: 'high',
      evidence: `API Key missing or grounding failed: ${evidence.aiVisibility.groundedResult}`,
      recommendation: `Provide a Gemini API key with Google Search grounding enabled to measure live visibility.`,
      title: 'Live AI Visibility (Grounded)'
    });
  } else {
    const isBrandMentioned = evidence.aiVisibility.groundedResult?.toLowerCase().includes(evidence.authority.derivedBrandName.toLowerCase());
    if (isBrandMentioned) {
      checks.push({
        id: 'ai-visibility-grounded',
        category: 'AI Visibility',
        status: 'pass',
        impact: 'high',
        effort: 'high',
        evidence: `Brand "${evidence.authority.derivedBrandName}" was mentioned in grounded response. Sources cited: ${evidence.aiVisibility.groundedSources?.length || 0}.`,
        recommendation: `Since "${evidence.authority.derivedBrandName}" appeared in the grounded response with ${evidence.aiVisibility.groundedSources?.length || 0} sources cited, monitor competitive queries next.`,
        title: 'Live AI Visibility (Grounded)'
      });
    } else {
      checks.push({
        id: 'ai-visibility-grounded',
        category: 'AI Visibility',
        status: 'fail',
        impact: 'high',
        effort: 'high',
        evidence: `Brand "${evidence.authority.derivedBrandName}" was NOT mentioned in the grounded response. Tested prompt: "${evidence.aiVisibility.promptsTested[0]}"`,
        recommendation: `Because "${evidence.authority.derivedBrandName}" was NOT mentioned in the grounded response for the prompt "${evidence.aiVisibility.promptsTested[0]}", focus on digital PR and external mentions to improve entity salience.`,
        title: 'Live AI Visibility (Grounded)'
      });
    }
  }

  return checks;
}
