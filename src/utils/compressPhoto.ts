import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

const MAX_WIDTH = 800;
const QUALITY = 0.6;

/**
 * Shrinks a picked photo to a small JPEG data URI. Photos are saved inside
 * Firestore documents, which cannot be larger than 1 MB.
 */
export const compressPhoto = async (uri: string): Promise<string> => {
  const image = await ImageManipulator.manipulate(uri).resize({ width: MAX_WIDTH }).renderAsync();
  const { base64 } = await image.saveAsync({ base64: true, compress: QUALITY, format: SaveFormat.JPEG });
  if (!base64) throw new Error('Could not read this photo. Please pick another one.');
  return `data:image/jpeg;base64,${base64}`;
};
