
import { GoogleGenAI, GenerateContentResponse, Type, Modality, VideoGenerationReferenceType } from "@google/genai";
import { AspectRatio, ImageSize } from "../types";

export class GeminiService {
  private static getClient() {
    return new GoogleGenAI({ apiKey: process.env.API_KEY });
  }

  static async generateThumbnailBackground(params: {
    prompt: string;
    style: string;
    aspectRatio: AspectRatio;
    highQuality?: boolean;
    imageSize?: ImageSize;
    baseImage?: string; // For editing
    editPrompt?: string;
  }): Promise<string | null> {
    const ai = this.getClient();
    const isPro = !!params.highQuality;
    const model = params.baseImage ? 'gemini-2.5-flash-image' : (isPro ? 'gemini-3-pro-image-preview' : 'gemini-2.5-flash-image');
    
    const contents: any[] = [];
    
    if (params.baseImage) {
      contents.push({
        inlineData: {
          data: params.baseImage.split(',')[1],
          mimeType: 'image/png'
        }
      });
      contents.push({ text: params.editPrompt || params.prompt });
    } else {
      const styleInstruction = `Style: ${params.style}. High-impact social media visual. Vibrant, high contrast.`;
      contents.push({ text: `${params.prompt}. ${styleInstruction}` });
    }

    const config: any = {
      imageConfig: {
        aspectRatio: params.aspectRatio,
      }
    };

    if (isPro && !params.baseImage) {
      config.imageConfig.imageSize = params.imageSize || '1K';
    }

    try {
      const response = await ai.models.generateContent({
        model,
        contents: { parts: contents },
        config
      });

      for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) return `data:image/png;base64,${part.inlineData.data}`;
      }
      return null;
    } catch (error) {
      console.error("Image Gen Error:", error);
      throw error;
    }
  }

  static async analyzeMedia(fileData: string, mimeType: string, prompt: string): Promise<string> {
    const ai = this.getClient();
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: {
        parts: [
          { inlineData: { data: fileData.split(',')[1], mimeType } },
          { text: prompt }
        ]
      }
    });
    return response.text || "No analysis generated.";
  }

  static async chatWithGrounding(message: string, useMaps: boolean = false): Promise<{ text: string; sources: any[] }> {
    const ai = this.getClient();
    const tools: any[] = [{ googleSearch: {} }];
    let toolConfig = undefined;

    if (useMaps) {
      tools.push({ googleMaps: {} });
      try {
        const pos = await new Promise<GeolocationPosition>((res, rej) => navigator.geolocation.getCurrentPosition(res, rej));
        toolConfig = {
          retrievalConfig: {
            latLng: { latitude: pos.coords.latitude, longitude: pos.coords.longitude }
          }
        };
      } catch (e) {
        console.warn("Location denied, using global maps context.");
      }
    }

    const response = await ai.models.generateContent({
      model: useMaps ? 'gemini-2.5-flash' : 'gemini-3-flash-preview',
      contents: message,
      config: { tools, toolConfig }
    });

    const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    return { text: response.text || "", sources };
  }

  static async generateVideo(imageUri: string, aspectRatio: '16:9' | '9:16', prompt?: string) {
    const ai = this.getClient();
    let operation = await ai.models.generateVideos({
      model: 'veo-3.1-fast-generate-preview',
      prompt: prompt || 'Animate this image with cinematic movement',
      image: {
        imageBytes: imageUri.split(',')[1],
        mimeType: 'image/png',
      },
      config: {
        numberOfVideos: 1,
        resolution: '720p',
        aspectRatio
      }
    });

    while (!operation.done) {
      await new Promise(resolve => setTimeout(resolve, 5000));
      operation = await ai.operations.getVideosOperation({ operation: operation });
    }

    const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
    const videoResponse = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
    const blob = await videoResponse.blob();
    return URL.createObjectURL(blob);
  }
}
