/* The editor's previews (Decap CMS): an article and an author profile as the site shows them, with the site's own
   styles (preview.css, made at build). Decap provides window.CMS and window.h. */
(function () {
  var CMS = window.CMS;
  var h = window.h;
  CMS.registerPreviewStyle("/admin/preview.css");

  function Article(props) {
    var entry = props.entry;
    var get = function (k) { return entry.getIn(["data", k]); };
    var image = get("image");
    return h("main", { id: "main" },
      h("article", { className: "article wrap" },
        get("draft") ? h("p", { className: "draft-marker" }, "Draft: not on the site") : null,
        h("h1", null, get("title") || "Untitled"),
        get("summary") ? h("p", { className: "lede" }, get("summary")) : null,
        image ? h("img", { src: props.getAsset(image).toString(), alt: get("image_alt") || "", style: { width: "100%", borderRadius: "0.5rem" } }) : null,
        h("div", { className: "prose body" }, props.widgetFor("body"))));
  }

  function Author(props) {
    var get = function (k) { return props.entry.getIn(["data", k]); };
    var photo = get("photo");
    return h("main", { id: "main" },
      h("section", { className: "wrap text-page" },
        h("div", { className: "card profile" },
          photo ? h("img", { src: props.getAsset(photo).toString(), alt: get("photo_alt") || "", style: { width: "8rem", borderRadius: "0.75rem" } }) : null,
          h("p", { className: "name" }, get("name") || "", " ", get("role") ? h("span", null, "· " + get("role")) : null),
          get("experience") ? h("p", { className: "muted" }, get("experience")) : null,
          get("bio") ? h("p", { className: "muted" }, get("bio")) : null)));
  }

  CMS.registerPreviewTemplate("insights", Article);
  CMS.registerPreviewTemplate("authors", Author);
})();
