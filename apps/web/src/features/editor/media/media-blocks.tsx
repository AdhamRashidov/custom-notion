import {
  audioParse,
  type BlockNoteEditor,
  createAudioBlockConfig,
  createFileBlockConfig,
  createImageBlockConfig,
  createVideoBlockConfig,
  fileParse,
  imageParse,
  videoParse,
} from '@blocknote/core';
import {
  AudioToExternalHTML,
  createReactBlockSpec,
  ImageToExternalHTML,
  LinkWithCaption,
  VideoToExternalHTML,
} from '@blocknote/react';
import { useState } from 'react';
import { mediaSrc } from '@/features/files/file-url';
import { embedUrl } from './embed';
import type { MediaType } from './insert-files';
import { MediaActions, type MediaBlock, MediaCaption } from './media-frame';
import { MEDIA_ICONS, MediaPlaceholder } from './media-placeholder';
import { Resizable } from './resizable';

type RenderProps = { block: MediaBlock; editor: BlockNoteEditor };

/** Hamma media bloklar uchun umumiy: bo'sh joy, tugmalar, izoh va ochilmagan fayl o'rniga karta. */
function MediaView({ block, editor }: RenderProps) {
  const [isCaptioning, setCaptioning] = useState(false);
  const type = block.type as MediaType;
  const { url, textAlignment } = block.props;
  if (!url) return <MediaPlaceholder blockId={block.id} type={type} canEdit={editor.isEditable} />;
  const isVisual = type === 'image' || type === 'video';
  return (
    <div
      contentEditable={false}
      className="group/media flex w-full flex-col"
      style={isVisual ? { alignItems: ALIGN[textAlignment ?? 'left'] } : undefined}
    >
      <div className={isVisual ? 'relative max-w-full' : 'relative w-full'}>
        <MediaContent key={url} block={block} editor={editor} />
        <MediaActions block={block} editor={editor} onCaption={() => setCaptioning(true)} />
      </div>
      <MediaCaption
        block={block}
        editor={editor}
        isOpen={isCaptioning}
        onClose={() => setCaptioning(false)}
      />
    </div>
  );
}

const ALIGN = { left: 'flex-start', center: 'center', right: 'flex-end', justify: 'flex-start' };

function MediaContent({ block, editor }: RenderProps) {
  const [isBroken, setBroken] = useState(false);
  const { url, name } = block.props;
  const src = mediaSrc(url);
  const label = name || 'Untitled';
  const onError = () => setBroken(true);
  if (!src || isBroken || block.type === 'file') {
    return <FileCard type={block.type as MediaType} name={label} src={src} isBroken={isBroken} />;
  }
  if (block.type === 'audio') {
    return (
      <audio
        controls
        preload="metadata"
        src={src}
        title={label}
        onError={onError}
        className="w-full pr-40"
      />
    );
  }
  if (block.type === 'image') {
    return (
      <Resizable block={block} editor={editor}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="rounded-sm" src={src} alt={name} draggable={false} onError={onError} />
      </Resizable>
    );
  }
  const embed = embedUrl(url);
  return (
    <Resizable block={block} editor={editor}>
      {embed ? (
        <iframe
          src={embed}
          title={label}
          allowFullScreen
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          className="aspect-video min-w-[min(640px,100%)] rounded-sm"
        />
      ) : (
        <video
          className="rounded-sm"
          controls
          playsInline
          preload="metadata"
          src={src}
          onError={onError}
        />
      )}
    </Resizable>
  );
}

type FileCardProps = { type: MediaType; name: string; src: string | null; isBroken: boolean };

function FileCard({ type, name, src, isBroken }: FileCardProps) {
  const Icon = MEDIA_ICONS[type];
  const className = 'flex min-h-9 w-full items-center gap-2 rounded-md px-1.5 py-1';
  const content = (
    <>
      <Icon aria-hidden className="size-5 shrink-0" />
      <span className="truncate">{name}</span>
      {isBroken && (
        <span className="text-muted-foreground shrink-0 text-sm">Preview isn’t available</span>
      )}
    </>
  );
  if (!src) return <span className={className}>{content}</span>;
  return (
    <a
      href={src}
      target="_blank"
      rel="noopener noreferrer"
      draggable={false}
      className={`${className} hover:bg-accent text-inherit! no-underline!`}
    >
      {content}
    </a>
  );
}

/** Boshqa ilovaga nusxalanganda fayl havola bo'lib boradi. */
const FileLink = ({ block: { props } }: { block: Pick<MediaBlock, 'props'> }) =>
  props.url && (
    <LinkWithCaption caption={props.caption}>
      <a href={props.url}>{props.name || props.url}</a>
    </LinkWithCaption>
  );

const render = ({ block, editor }: { block: unknown; editor: unknown }) => (
  <MediaView block={block as MediaBlock} editor={editor as BlockNoteEditor} />
);

/** Begona sahifadan nusxalanganda ochib bo'lmaydigan (`data:`, `file:`) manzilli rasm tashlanadi. */
const onlyLoadable =
  <T extends { url?: string } | undefined>(parse: (element: HTMLElement) => T) =>
  (element: HTMLElement): T | undefined => {
    const props = parse(element);
    return props?.url && !mediaSrc(props.url) ? undefined : props;
  };

/**
 * Sozlamalari BlockNote'nikidek qoladi (server ham shu sxemani o'qiydi), faqat ko'rinishi bizniki.
 * `runsBefore` nusxalangan HTML'ni oddiy havoladan oldin tanish uchun.
 */
export const mediaBlocks = {
  image: createReactBlockSpec(createImageBlockConfig, (config) => ({
    render,
    parse: onlyLoadable(imageParse(config)),
    toExternalHTML: ImageToExternalHTML,
    runsBefore: ['file'],
  }))(),
  video: createReactBlockSpec(createVideoBlockConfig, (config) => ({
    render,
    parse: onlyLoadable(videoParse(config)),
    toExternalHTML: VideoToExternalHTML,
    runsBefore: ['file'],
  }))(),
  audio: createReactBlockSpec(createAudioBlockConfig, (config) => ({
    render,
    parse: onlyLoadable(audioParse(config)),
    toExternalHTML: AudioToExternalHTML,
    runsBefore: ['file'],
  }))(),
  file: createReactBlockSpec(createFileBlockConfig, () => ({
    render,
    parse: onlyLoadable(fileParse()),
    toExternalHTML: FileLink,
  }))(),
};
