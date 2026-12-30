// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

use gtk::{glib, prelude::*, subclass::prelude::*};
use std::{mem::offset_of, ptr};

#[repr(C)]
struct Record {
    prefix: u8,
    value: u64,
    suffix: u8,
}

fn aligned_access() {
    let mut record = Record {
        prefix: 1,
        value: 2,
        suffix: 3,
    };
    let field = gtk::offset_of!(Record => value);
    assert_eq!(field.get_byte_offset(), offset_of!(Record, value));
    assert!(field.preserves_alignment());
    assert!(ptr::eq(field.apply(&record), &record.value));
    *field.apply_mut(&mut record) = 42;
    assert_eq!((record.prefix, record.value, record.suffix), (1, 42, 3));
}

mod imp {
    use super::*;

    #[derive(Default, gtk::CompositeTemplate)]
    #[template(file = "layout.ui")]
    #[repr(C)]
    pub struct Layout {
        #[template_child]
        pub title: TemplateChild<gtk::Label>,
        pub separator: u8,
        #[template_child]
        pub status: TemplateChild<gtk::Label>,
    }

    #[glib::object_subclass]
    impl ObjectSubclass for Layout {
        const NAME: &'static str = "DuskcueLayoutFixture";
        type Type = super::Layout;
        type ParentType = gtk::Box;

        fn class_init(klass: &mut Self::Class) {
            Self::bind_template(klass);
        }

        fn instance_init(obj: &glib::subclass::InitializingObject<Self>) {
            obj.init_template();
        }
    }

    impl ObjectImpl for Layout {}
    impl WidgetImpl for Layout {}
    impl ContainerImpl for Layout {}
    impl BoxImpl for Layout {}
}

glib::wrapper! {
    pub struct Layout(ObjectSubclass<imp::Layout>) @extends gtk::Box, gtk::Container, gtk::Widget;
}

fn template_binding() {
    let title = gtk::offset_of!(imp::Layout => title);
    let status = gtk::offset_of!(imp::Layout => status);
    assert!(title.preserves_alignment() && status.preserves_alignment());
    assert_eq!(title.get_byte_offset(), offset_of!(imp::Layout, title));
    assert_eq!(status.get_byte_offset(), offset_of!(imp::Layout, status));

    let (parent, first, second) = {
        let widget: Layout = glib::Object::new();
        let children = widget.children();
        assert_eq!(children.len(), 2);
        let title = widget.imp().title.get();
        let status = widget.imp().status.get();
        assert_ne!(title, status);
        for (id, child) in [("title", &title), ("status", &status)] {
            let bound = widget.template_child(Layout::static_type(), id).unwrap();
            assert_eq!(bound, *child);
            assert_eq!(child.parent().unwrap(), widget);
        }
        assert_eq!(title.text(), "Library");
        assert_eq!(status.text(), "Ready");
        status.set_text("Playing");
        assert_eq!(title.text(), "Library");
        assert_eq!(widget.imp().status.text(), "Playing");
        assert_eq!(widget.imp().separator, 0);
        (widget.downgrade(), title.downgrade(), status.downgrade())
    };
    assert!(parent.upgrade().is_none());
    assert!(first.upgrade().is_none());
    assert!(second.upgrade().is_none());
}

pub(super) fn verify() {
    aligned_access();
    template_binding();
}
