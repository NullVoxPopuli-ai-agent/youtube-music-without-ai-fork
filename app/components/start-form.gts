import Component from "@glimmer/component";
import { tracked } from "@glimmer/tracking";
import { service } from "@ember/service";

import { Button } from "nvp.ui/button";

import { youTubeIdOf } from "#utils/youtube.ts";

import type RadioService from "#services/radio.ts";

export class StartForm extends Component {
  @service declare radio: RadioService;

  @tracked error: string | undefined;

  submit = (event: SubmitEvent) => {
    event.preventDefault();

    const form = event.target as HTMLFormElement;
    const text = new FormData(form).get("song");
    const id = typeof text === "string" ? youTubeIdOf(text) : undefined;

    if (!id) {
      this.error = "Paste a link to a song on YouTube or YouTube Music.";

      return;
    }

    this.error = undefined;
    form.reset();
    this.radio.start(id);
  };

  <template>
    <form class="start" {{on "submit" this.submit}}>
      <label for="song">Start a radio from a song</label>
      <div class="row">
        <input
          id="song"
          name="song"
          type="text"
          placeholder="https://music.youtube.com/watch?v=…"
          autocomplete="off"
          aria-invalid={{if this.error "true"}}
          aria-describedby={{if this.error "song-error"}}
        />
        <Button type="submit" @variant="primary">Start</Button>
      </div>
      {{#if this.error}}
        <p id="song-error" class="error">{{this.error}}</p>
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
        color: var(--color-danger);
      }
    </style>
  </template>
}
