import Component from "@glimmer/component";
import { tracked } from "@glimmer/tracking";
import { service } from "@ember/service";

import { Button } from "nvp.ui/button";

import { SiteText } from "#components/site-link.gts";
import { youTubeIdOf, youTubeListOf } from "#utils/youtube.ts";

import type MixesService from "#services/mixes.ts";
import type RadioService from "#services/radio.ts";

export class StartForm extends Component {
  @service declare radio: RadioService;
  @service declare mixes: MixesService;

  @tracked error: string | undefined;

  submit = (event: SubmitEvent) => {
    event.preventDefault();

    const form = event.target as HTMLFormElement;
    const value = new FormData(form).get("song");
    const text = typeof value === "string" ? value : "";
    const list = youTubeListOf(text);
    const id = youTubeIdOf(text);

    if (!list && !id) {
      this.error = "Paste a link to a song or a playlist on YouTube or YouTube Music.";

      return;
    }

    this.error = undefined;
    form.reset();

    if (list) {
      this.radio.playList(list);
      void this.mixes.save(list);
    } else if (id) {
      this.radio.start(id);
    }
  };

  <template>
    <form class="start" {{on "submit" this.submit}}>
      <div class="row">
        <input
          id="song"
          name="song"
          aria-label="Link to a song or a playlist"
          type="text"
          placeholder="A song or playlist link"
          autocomplete="off"
          aria-invalid={{if this.error "true"}}
          aria-describedby={{if this.error "song-error"}}
        />
        <Button type="submit" @variant="primary">Start</Button>
      </div>
      {{#if this.error}}
        <p id="song-error" class="error"><SiteText @text={{this.error}} /></p>
      {{/if}}
    </form>

    <style scoped>
      .start {
        display: grid;
        gap: var(--gap-1);
      }

      .row {
        display: flex;
        gap: var(--gap-2);
      }

      .row input {
        flex: 1;
        min-inline-size: 0;
      }

      .error {
        margin: 0;
        color: var(--color-danger-text);
      }
    </style>
  </template>
}
