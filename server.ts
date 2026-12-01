import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT ?? 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const app = express();
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

/**
 * Proxies official Pathbuilder 2e JSON export by strictly numeric ID (prevents SSRF).
 */
app.get('/api/pathbuilder/:id', async (req: Request, res: Response) => {
  const rawId = String(req.params.id ?? '').trim();
  if (!/^\d{1,10}$/.test(rawId)) {
    res.status(400).json({ error: 'Pathbuilder JSON ID must be a numeric ID (1 to 10 digits).' });
    return;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const upstreamUrl = `https://pathbuilder2e.com/json.php?id=${encodeURIComponent(rawId)}`;
    const upstream = await fetch(upstreamUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'WayfinderChronicle/2.0',
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!upstream.ok) {
      res.status(502).json({
        error: `Pathbuilder returned HTTP ${upstream.status}. You can upload or paste the JSON file directly.`,
      });
      return;
    }

    const data = (await upstream.json()) as Record<string, unknown>;
    if (!data || data.success === false || !data.build) {
      res.status(404).json({
        error: 'Character not found or private. Ensure you clicked "Export JSON" inside Pathbuilder 2e.',
      });
      return;
    }

    res.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to reach Pathbuilder 2e.';
    res.status(502).json({
      error: `Could not reach Pathbuilder (${message}). Upload or paste the exported JSON directly instead.`,
    });
  }
});

/**
 * On-Demand PF2e Remastered Official Rulebook Spell/Feat Resolver.
 * Populates exact structured rules for obscure or splatbook spells & feats imported from Pathbuilder 2e
 * so they can be cached locally and executed cleanly during tactical combat.
 */
app.post('/api/rules/resolve', async (req: Request, res: Response) => {
  try {
    const { kind, name, rank, tradition, className } = req.body ?? {};
    const cleanName = String(name ?? '').trim().slice(0, 100);
    if (!cleanName || (kind !== 'spell' && kind !== 'feat')) {
      res.status(400).json({ error: 'Provide kind ("spell" | "feat") and name.' });
      return;
    }

    const ai = getAiClient();

    if (kind === 'spell') {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Return exact Pathfinder Second Edition Remastered structured combat parameters for the official PF2e spell "${cleanName}" (rank ${Number(rank) || 1}, tradition ${String(tradition ?? 'arcane')}). Keep description concise (1-2 sentences).`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              actions: { type: Type.STRING, description: 'One of: 1, 2, 3, variable, reaction, free' },
              targetType: { type: Type.STRING, description: 'One of: singleEnemy, singleAlly, self, aoeBurst, aoeCone, aoeLine, multiEnemy, emanation, utility' },
              rangeFt: { type: Type.INTEGER },
              areaRadiusFt: { type: Type.INTEGER },
              saveType: { type: Type.STRING, description: 'fortitude, reflex, will, or empty string' },
              isSpellAttack: { type: Type.BOOLEAN },
              damageFormula: { type: Type.STRING, description: 'e.g. 2d6 or empty string' },
              healFormula: { type: Type.STRING, description: 'e.g. 2d8+8 or empty string' },
              damageType: { type: Type.STRING },
              conditionName: { type: Type.STRING, description: 'Off-Guard, Frightened, Prone, Slowed, Clumsy, Enfeebled, Dazzled, Blessed, Quickened, or empty' },
              conditionValue: { type: Type.INTEGER },
              description: { type: Type.STRING },
            },
            required: ['actions', 'targetType', 'rangeFt', 'isSpellAttack', 'description'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      const actionMap: Record<string, 1 | 2 | 3 | 'variable' | 'reaction' | 'free'> = {
        '1': 1, '2': 2, '3': 3, variable: 'variable', reaction: 'reaction', free: 'free',
      };
      const validTargets = new Set([
        'singleEnemy', 'singleAlly', 'self', 'aoeBurst', 'aoeCone', 'aoeLine', 'multiEnemy', 'emanation', 'utility',
      ]);

      res.json({
        resolved: {
          actions: actionMap[String(parsed.actions)] ?? 2,
          targetType: validTargets.has(String(parsed.targetType)) ? parsed.targetType : 'singleEnemy',
          rangeFt: Math.max(0, Number(parsed.rangeFt) || 30),
          areaRadiusFt: Number(parsed.areaRadiusFt) > 0 ? Number(parsed.areaRadiusFt) : undefined,
          saveType: ['fortitude', 'reflex', 'will'].includes(String(parsed.saveType).toLowerCase())
            ? String(parsed.saveType).toLowerCase()
            : undefined,
          isSpellAttack: Boolean(parsed.isSpellAttack),
          damageFormula: parsed.damageFormula ? String(parsed.damageFormula) : undefined,
          healFormula: parsed.healFormula ? String(parsed.healFormula) : undefined,
          damageType: parsed.damageType ? String(parsed.damageType).toLowerCase() : undefined,
          conditionApplied: parsed.conditionName
            ? { name: String(parsed.conditionName), value: Number(parsed.conditionValue) || 1 }
            : undefined,
          description: String(parsed.description || 'Official Pathfinder 2e spell.'),
          ruleStatus: 'resolved',
        },
      });
      return;
    }

    // Feat resolution
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Return exact Pathfinder Second Edition Remastered structured rules for the official PF2e feat/feature "${cleanName}" (class context: ${String(className ?? 'any')}). Keep summary crisp (1-2 sentences).`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            actions: { type: Type.STRING, description: 'One of: 1, 2, 3, reaction, free, passive' },
            summary: { type: Type.STRING },
            rollType: { type: Type.STRING, description: 'One of: none, strike, skill, save' },
            damageFormula: { type: Type.STRING },
            damageType: { type: Type.STRING },
            healFormula: { type: Type.STRING },
            conditionName: { type: Type.STRING },
            conditionValue: { type: Type.INTEGER },
          },
          required: ['actions', 'summary'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    const actionMap: Record<string, 1 | 2 | 3 | 'reaction' | 'free' | 'passive'> = {
      '1': 1, '2': 2, '3': 3, reaction: 'reaction', free: 'free', passive: 'passive',
    };
    const act = actionMap[String(parsed.actions)] ?? 'passive';

    res.json({
      resolved: {
        actions: act,
        summary: String(parsed.summary || 'Official Pathfinder 2e feat.'),
        combatActionKey: act !== 'passive' ? 'custom_active' : undefined,
        customRule:
          act !== 'passive'
            ? {
                actions: act,
                rollType: ['strike', 'skill', 'save'].includes(String(parsed.rollType))
                  ? String(parsed.rollType)
                  : 'none',
                damageFormula: parsed.damageFormula ? String(parsed.damageFormula) : undefined,
                damageType: parsed.damageType ? String(parsed.damageType) : undefined,
                healFormula: parsed.healFormula ? String(parsed.healFormula) : undefined,
                conditionName: parsed.conditionName ? String(parsed.conditionName) : undefined,
                conditionValue: Number(parsed.conditionValue) || 1,
                notes: String(parsed.summary || ''),
              }
            : undefined,
        ruleStatus: 'resolved',
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to resolve rules.';
    res.status(500).json({ error: message });
  }
});

/**
 * AI Full-Body Character & NPC Token Image Generator.
 * Calls Gemini image generation to produce a whole-body tabletop RPG standee on a pure #FFFFFF
 * backdrop (automatically converted to a true alpha-transparent PNG on the client).
 */
app.post('/api/portraits/generate', async (req: Request, res: Response) => {
  try {
    const {
      name,
      ancestry,
      heritage,
      className,
      subclass,
      faction,
      physicalDescription,
      backgroundSummary,
      companionKind,
      role,
    } = req.body ?? {};

    const cleanName = String(name ?? 'Pathfinder Agent').trim().slice(0, 80);
    const ai = getAiClient();

    const subjectRole = companionKind && companionKind !== 'none'
      ? `${String(companionKind)} companion (${String(className ?? 'creature')})`
      : `${String(ancestry ?? 'Human')}${heritage ? ` (${String(heritage)})` : ''} ${String(className ?? role ?? 'Adventurer')}${subclass ? ` — ${String(subclass)}` : ''}`;

    const imagePrompt = [
      `Full-body head-to-toe tabletop RPG character miniature illustration of ${cleanName}, a ${subjectRole}.`,
      faction ? `Faction insignia: ${String(faction)}.` : '',
      physicalDescription ? `Appearance & gear: ${String(physicalDescription).slice(0, 420)}.` : '',
      backgroundSummary ? `Theme cue: ${String(backgroundSummary).slice(0, 180)}.` : '',
      'Rich painted fantasy RPG art style with crisp dark ink outlines, heroic ready stance, entire figure from top of head to bottom of boots completely visible with generous margin.',
      'Isolated on a completely flat pure solid #FFFFFF white background, zero cast shadow, zero ground shadow, no pedestal, no base, no text, no frame.',
    ]
      .filter(Boolean)
      .join(' ');

    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite-image',
      contents: {
        parts: [{ text: imagePrompt }],
      },
      config: {
        imageConfig: {
          aspectRatio: '3:4',
        },
      },
    });

    let imageDataUrl: string | null = null;
    for (const part of response.candidates?.[0]?.content?.parts ?? []) {
      if (part.inlineData?.data) {
        const mime = part.inlineData.mimeType ?? 'image/png';
        imageDataUrl = `data:${mime};base64,${part.inlineData.data}`;
        break;
      }
    }

    if (!imageDataUrl) {
      return res.status(502).json({
        error: 'Image generator returned no image data. Try again or upload a transparent PNG token.',
      });
    }

    return res.json({ imageDataUrl, source: 'gemini' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to generate character token image.';
    const isQuotaOrBilling =
      message.includes('RESOURCE_EXHAUSTED') ||
      message.includes('429') ||
      message.includes('403') ||
      message.includes('PERMISSION_DENIED') ||
      message.toLowerCase().includes('billing') ||
      message.toLowerCase().includes('quota');
    return res.status(isQuotaOrBilling ? 402 : 500).json({
      error: isQuotaOrBilling
        ? 'Live AI image generation requires a billing-enabled Gemini API key in Settings > Secrets. You can also upload any transparent PNG token directly.'
        : message,
    });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Wayfinder Chronicle server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
